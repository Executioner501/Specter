import { ToolDecorator as Tool, Widget, ExecutionContext, Injectable, z } from '@nitrostack/core';
import { ClauseService } from './clause.service.js';
import { getContractConfig } from './legal-reference.js';

const ContractTypeEnum = z.enum(['legal', 'employment', 'influencer', 'vendor_nda']);

const ClauseSchema = z.object({
    id: z.string(),
    text: z.string(),
    category: z.string(),
    categoryLabel: z.string(),
    riskLevel: z.enum(['red', 'yellow', 'green']),
    reason: z.string(),
});

const AnalyzeClausesSchema = z.object({
    contractText: z.string().min(20).describe('The full text of the contract to analyze'),
    contractType: ContractTypeEnum.describe(
        'What kind of contract this is: "legal" (general legal/commercial), "employment" (offer letters/employment contracts), "influencer" (brand/influencer collaboration deals), or "vendor_nda" (vendor agreements and NDAs).',
    ),
});

const CheckComplianceSchema = z.object({
    contractText: z.string().min(20).describe('The full text of the contract (used only if clauses are not supplied)'),
    contractType: ContractTypeEnum.describe('The contract type — must match the type used in analyze_clauses'),
    clauses: z
        .array(ClauseSchema)
        .optional()
        .describe('Clauses previously returned by analyze_clauses. If omitted, clauses will be re-extracted from contractText automatically.'),
});

const NegotiateSchema = z.object({
    contractType: ContractTypeEnum.describe('The contract type this clause belongs to'),
    clauseText: z.string().min(5).describe('The clause text to generate a redline for'),
    category: z.string().describe('The clause category id, e.g. "non_compete" (from analyze_clauses output)'),
    representing: z
        .string()
        .describe('Which party the user represents, e.g. "employee", "employer", "influencer", "brand", "vendor", "client"'),
});

const CompareSchema = z.object({
    contractType: ContractTypeEnum.describe('The contract type this clause belongs to'),
    clauseText: z.string().min(5).describe('The clause text to benchmark against market norms'),
    category: z.string().describe('The clause category id, e.g. "payment" (from analyze_clauses output)'),
});

function riskCardWidget(route: string) {
    return { route, prefersBorder: true };
}

@Injectable({ deps: [ClauseService] })
export class ClauseTools {
    constructor(private readonly clauseService: ClauseService) { }

    @Tool({
        name: 'analyze_clauses',
        description:
            'Extracts every distinct clause from contract text, classifies each into a category ' +
            '(termination, indemnity, IP, payment, exclusivity, non-compete, liability, auto-renewal, etc. ' +
            'depending on contract_type), and assigns a risk level (red/yellow/green) with a plain-English reason. ' +
            'Renders an interactive risk-card widget. Always call this first before check_legal_compliance, ' +
            'negotiate_suggestions, or compare_to_market.',
        inputSchema: AnalyzeClausesSchema,
        examples: {
            request: { contractText: 'This Agreement shall automatically renew for successive one-year terms unless either party provides 90 days written notice...', contractType: 'vendor_nda' },
            response: {
                contractType: 'vendor_nda',
                clauses: [
                    { id: 'c1', text: 'This Agreement shall automatically renew for successive one-year terms unless either party provides 90 days written notice.', category: 'auto_renewal', categoryLabel: 'Auto-Renewal', riskLevel: 'yellow', reason: 'Long notice window makes it easy to miss the opt-out deadline.' },
                ],
                riskSummary: { red: 0, yellow: 1, green: 0, total: 1 },
            },
        },
    })
    @Widget(riskCardWidget('risk-card'))
    async analyzeClauses(args: z.infer<typeof AnalyzeClausesSchema>, ctx: ExecutionContext) {
        ctx.logger.info('Analyzing clauses', { contractType: args.contractType, length: args.contractText.length });

        const { clauses, riskSummary } = await this.clauseService.analyzeClauses(args.contractText, args.contractType);

        return {
            mode: 'analysis' as const,
            contractType: args.contractType,
            contractTypeLabel: getContractConfig(args.contractType).label,
            clauses,
            riskSummary,
            disclaimer: 'This analysis is informational only and does not constitute legal advice.',
        };
    }

    @Tool({
        name: 'check_legal_compliance',
        description:
            'Cross-checks flagged clauses against real Indian statutory law (Indian Contract Act 1872 Sections 23/27/28, ' +
            'Consumer Protection Act 2019, POSH Act 2013, IT Act 2000 — chosen based on contract_type) and flags clauses ' +
            'that are likely void or unenforceable, citing the specific section. Renders the risk-card widget enriched ' +
            'with compliance flags. Call analyze_clauses first (or pass its "clauses" output here) so this tool has ' +
            'clauses to check.',
        inputSchema: CheckComplianceSchema,
        examples: {
            request: {
                contractText: 'Employee shall not, for a period of 5 years anywhere in India, engage in any business competitive with the Company.',
                contractType: 'employment',
            },
            response: {
                contractType: 'employment',
                complianceFlags: [
                    { clauseId: 'c1', clauseCategory: 'Non-Compete', statute: 'Indian Contract Act, 1872', section: 'Section 27', issue: 'A post-employment non-compete of this breadth is likely void as a restraint of trade.', severity: 'likely_void' },
                ],
            },
        },
    })
    @Widget(riskCardWidget('risk-card'))
    async checkLegalCompliance(args: z.infer<typeof CheckComplianceSchema>, ctx: ExecutionContext) {
        ctx.logger.info('Checking legal compliance', { contractType: args.contractType, hasClauses: !!args.clauses });

        let clauses = args.clauses;
        if (!clauses || clauses.length === 0) {
            const analysis = await this.clauseService.analyzeClauses(args.contractText, args.contractType);
            clauses = analysis.clauses;
        }

        const complianceFlags = await this.clauseService.checkLegalCompliance(args.contractType, clauses);

        const riskSummary = {
            red: clauses.filter(c => c.riskLevel === 'red').length,
            yellow: clauses.filter(c => c.riskLevel === 'yellow').length,
            green: clauses.filter(c => c.riskLevel === 'green').length,
            total: clauses.length,
        };

        return {
            mode: 'compliance' as const,
            contractType: args.contractType,
            contractTypeLabel: getContractConfig(args.contractType).label,
            clauses,
            riskSummary,
            complianceFlags,
            disclaimer:
                'This compliance check is informational only and does not constitute legal advice. Always consult a qualified lawyer before acting on flagged clauses.',
        };
    }

    @Tool({
        name: 'negotiate_suggestions',
        description:
            'Given a flagged clause and which party the user represents (e.g. influencer vs brand, employee vs employer), ' +
            'suggests redline/counter-language aware of typical leverage imbalance for that contract type.',
        inputSchema: NegotiateSchema,
        examples: {
            request: { contractType: 'employment', clauseText: 'Employee shall not work for any competitor for 5 years.', category: 'non_compete', representing: 'employee' },
            response: {
                suggestion: {
                    original: 'Employee shall not work for any competitor for 5 years.',
                    suggestedRedline: 'For 12 months following termination, and only within the same city, Employee shall not join a direct competitor in an equivalent role.',
                    rationale: 'Narrows scope to a defensible time/geography, improving enforceability while limiting harm to the employee.',
                },
            },
        },
    })
    async negotiateSuggestions(args: z.infer<typeof NegotiateSchema>, ctx: ExecutionContext) {
        ctx.logger.info('Generating negotiation suggestion', { contractType: args.contractType, category: args.category, representing: args.representing });

        const suggestion = await this.clauseService.negotiateSuggestions(
            args.contractType,
            args.clauseText,
            args.category,
            args.representing,
        );

        return {
            contractType: args.contractType,
            representing: args.representing,
            suggestion,
            disclaimer: 'This suggestion is informational only and does not constitute legal advice.',
        };
    }

    @Tool({
        name: 'compare_to_market',
        description:
            'Benchmarks a clause against typical market norms for that contract type ' +
            '(e.g. "this NDA confidentiality clause is stricter than typical").',
        inputSchema: CompareSchema,
        examples: {
            request: { contractType: 'vendor_nda', clauseText: 'Confidentiality obligations survive in perpetuity.', category: 'confidentiality' },
            response: {
                comparison: {
                    benchmark: 'stricter_than_market',
                    explanation: 'Perpetual confidentiality with no carve-outs is stricter than the typical 2-5 year term seen in vendor NDAs.',
                    typicalPractice: 'Most vendor NDAs cap confidentiality at 2-5 years and exclude independently developed or publicly available information.',
                },
            },
        },
    })
    async compareToMarket(args: z.infer<typeof CompareSchema>, ctx: ExecutionContext) {
        ctx.logger.info('Comparing clause to market', { contractType: args.contractType, category: args.category });

        const comparison = await this.clauseService.compareToMarket(args.contractType, args.clauseText, args.category);

        return {
            contractType: args.contractType,
            comparison,
            disclaimer: 'This comparison is informational only and does not constitute legal advice.',
        };
    }
}
