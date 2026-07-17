import { Injectable } from '@nitrostack/core';
import { GeminiService } from './gemini.service.js';
import { getContractConfig } from './legal-reference.js';
import type {
    Clause,
    ComplianceFlag,
    ContractType,
    MarketComparison,
    NegotiationSuggestion,
    RiskSummary,
} from './clause.types.js';

const MAX_CONTRACT_CHARS = 20000;

/**
 * The shared clause-analysis engine.
 *
 * This is the ONE engine referenced in the README: clause extraction ->
 * classification -> risk scoring -> (optional) compliance / negotiation /
 * market comparison. Every method here takes `contractType` as a plain
 * parameter and pulls its rules from legal-reference.ts — nothing here is
 * hard-coded to a specific vertical.
 */
@Injectable({ deps: [GeminiService] })
export class ClauseService {
    constructor(private readonly gemini: GeminiService) { }

    private truncate(text: string): string {
        if (text.length <= MAX_CONTRACT_CHARS) return text;
        return text.slice(0, MAX_CONTRACT_CHARS) + '\n\n[...contract truncated for length...]';
    }

    /** Step 1+2+3: extract every clause, classify it, and assign a risk level. */
    async analyzeClauses(contractText: string, contractType: ContractType): Promise<{ clauses: Clause[]; riskSummary: RiskSummary }> {
        const config = getContractConfig(contractType);
        const categoryList = config.categories.map(c => `- "${c.id}" (${c.label}): ${c.description}`).join('\n');

        const prompt = `You are a contract-review engine analyzing a "${config.label}" contract.

CONTRACT TEXT:
"""
${this.truncate(contractText)}
"""

TASK:
1. Split the contract into distinct clauses (a clause is one self-contained provision; a numbered section may contain multiple clauses).
2. Classify each clause into exactly one of these categories (use the category "id" exactly as written). If a clause doesn't fit any category, use category id "other":
${categoryList}
3. Assign a risk level to each clause:
   - "red": high risk — likely to significantly disadvantage one party, or legally dubious.
   - "yellow": caution — ambiguous, one-sided in a minor way, or worth negotiating.
   - "green": standard/fair — balanced or boilerplate.

RISK GUIDANCE FOR THIS CONTRACT TYPE:
${config.riskGuidance}

Only include clauses that are actually present in the contract text above. Do not invent clauses.

Respond with ONLY a JSON object of this exact shape, no markdown, no commentary:
{
  "clauses": [
    { "text": "<verbatim or lightly cleaned clause text>", "category": "<category id>", "riskLevel": "red|yellow|green", "reason": "<one or two sentence plain-English reason>" }
  ]
}`;

        const result = await this.gemini.generateJson<{ clauses: Array<{ text: string; category: string; riskLevel: string; reason: string }> }>(prompt);

        const categoryLabelMap = new Map(config.categories.map(c => [c.id, c.label]));

        const clauses: Clause[] = (result.clauses || []).map((c, i) => ({
            id: `c${i + 1}`,
            text: c.text,
            category: c.category || 'other',
            categoryLabel: categoryLabelMap.get(c.category) || 'Other',
            riskLevel: (c.riskLevel === 'red' || c.riskLevel === 'yellow' || c.riskLevel === 'green') ? c.riskLevel : 'yellow',
            reason: c.reason || 'No specific reason provided.',
        }));

        const riskSummary: RiskSummary = {
            red: clauses.filter(c => c.riskLevel === 'red').length,
            yellow: clauses.filter(c => c.riskLevel === 'yellow').length,
            green: clauses.filter(c => c.riskLevel === 'green').length,
            total: clauses.length,
        };

        return { clauses, riskSummary };
    }

    /** Step 4 (compliance): cross-check clauses against Indian statutory law for this contract type. */
    async checkLegalCompliance(
        contractType: ContractType,
        clauses: Clause[],
    ): Promise<ComplianceFlag[]> {
        const config = getContractConfig(contractType);

        // Only bother sending clauses that are flagged (red/yellow) or whose
        // category has an applicable statute — cuts prompt size and noise.
        const relevantCategoryIds = new Set(config.statutes.flatMap(s => s.relevantCategories));
        const candidateClauses = clauses.filter(
            c => c.riskLevel !== 'green' || relevantCategoryIds.has(c.category),
        );

        if (candidateClauses.length === 0) {
            return [];
        }

        const statuteList = config.statutes
            .map(s => `- ${s.statute}, ${s.section} (applies to: ${s.relevantCategories.join(', ')}): ${s.description}`)
            .join('\n');

        const clauseList = candidateClauses
            .map(c => `[${c.id}] (category: ${c.category}) "${c.text}"`)
            .join('\n\n');

        const prompt = `You are a legal-compliance cross-checker for a "${config.label}" contract governed by Indian law.

Only check against these specific statutes — do NOT invent other laws, and do NOT reference the Indian Constitution (it binds the state, not private contracts):
${statuteList}

CLAUSES TO CHECK:
${clauseList}

TASK:
For each clause that is likely void, likely unenforceable, or otherwise raises a compliance concern under one of the statutes above, produce a flag. Not every clause needs a flag — only flag genuine concerns. Cite the specific section.

Respond with ONLY a JSON object of this exact shape, no markdown, no commentary:
{
  "flags": [
    {
      "clauseId": "<id from the list above, e.g. c3>",
      "statute": "<statute name, e.g. Indian Contract Act, 1872>",
      "section": "<section, e.g. Section 27>",
      "issue": "<plain-English explanation of why this clause is likely void/unenforceable/risky under that section>",
      "severity": "likely_void|likely_unenforceable|caution"
    }
  ]
}`;

        const result = await this.gemini.generateJson<{ flags: Array<{ clauseId: string; statute: string; section: string; issue: string; severity: string }> }>(prompt);

        const clauseCategoryMap = new Map(clauses.map(c => [c.id, c.categoryLabel]));

        return (result.flags || [])
            .filter(f => clauseCategoryMap.has(f.clauseId))
            .map(f => ({
                clauseId: f.clauseId,
                clauseCategory: clauseCategoryMap.get(f.clauseId) || 'Other',
                statute: f.statute,
                section: f.section,
                issue: f.issue,
                severity: (f.severity === 'likely_void' || f.severity === 'likely_unenforceable' || f.severity === 'caution')
                    ? f.severity
                    : 'caution',
            }));
    }

    /** Stretch tool: redline / counter-language suggestions, aware of which party the user represents. */
    async negotiateSuggestions(
        contractType: ContractType,
        clauseText: string,
        category: string,
        representing: string,
    ): Promise<NegotiationSuggestion> {
        const config = getContractConfig(contractType);
        const categoryLabel = config.categories.find(c => c.id === category)?.label || category;

        const prompt = `You are negotiation counsel for a "${config.label}" contract, representing the "${representing}" side.

CLAUSE (category: ${categoryLabel}):
"""
${clauseText}
"""

TASK:
Suggest redline/counter-language for this clause that better protects the party the user represents ("${representing}"), while remaining realistic given typical leverage imbalance in this kind of deal. Keep the suggested redline concise (a rewritten version of the clause, not a full contract).

Respond with ONLY a JSON object of this exact shape, no markdown, no commentary:
{
  "suggestedRedline": "<rewritten clause text>",
  "rationale": "<1-3 sentences explaining what changed and why it protects the ${representing}>"
}`;

        const result = await this.gemini.generateJson<{ suggestedRedline: string; rationale: string }>(prompt);

        return {
            original: clauseText,
            suggestedRedline: result.suggestedRedline,
            rationale: result.rationale,
        };
    }

    /** Stretch tool: benchmark a clause against typical market norms for this contract type. */
    async compareToMarket(
        contractType: ContractType,
        clauseText: string,
        category: string,
    ): Promise<MarketComparison> {
        const config = getContractConfig(contractType);
        const categoryLabel = config.categories.find(c => c.id === category)?.label || category;

        const prompt = `You are benchmarking a contract clause against typical market norms.

CONTRACT TYPE: ${config.label}
CLAUSE CATEGORY: ${categoryLabel}
CLAUSE TEXT:
"""
${clauseText}
"""

TASK:
Compare this clause to typical market practice for this category in this type of contract. Classify it as stricter than market, typical for market, or looser than market (looser = more favorable to the person signing / less protective of the drafting party).

Respond with ONLY a JSON object of this exact shape, no markdown, no commentary:
{
  "benchmark": "stricter_than_market|typical_for_market|looser_than_market",
  "explanation": "<1-3 sentences comparing this clause to typical practice>",
  "typicalPractice": "<1-2 sentences describing what a typical/market-standard version of this clause looks like>"
}`;

        return this.gemini.generateJson<MarketComparison>(prompt);
    }
}
