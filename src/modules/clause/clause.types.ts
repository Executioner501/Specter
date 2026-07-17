/**
 * Shared types for the ClauseMCP clause-analysis engine.
 * These types are used across all contract types (legal, employment,
 * influencer, vendor_nda) — the contract type is a parameter, not a
 * separate type hierarchy.
 */

export type ContractType = 'legal' | 'employment' | 'influencer' | 'vendor_nda';

export type RiskLevel = 'red' | 'yellow' | 'green';

export interface Clause {
    /** Stable short id, e.g. "c1", "c2" */
    id: string;
    /** The verbatim (or lightly cleaned) clause text extracted from the contract */
    text: string;
    /** Category this clause was classified into, e.g. "non_compete", "termination" */
    category: string;
    /** Human readable label for the category, e.g. "Non-Compete" */
    categoryLabel: string;
    /** red = high risk, yellow = caution, green = standard/fair */
    riskLevel: RiskLevel;
    /** Plain-English reason for the assigned risk level */
    reason: string;
}

export interface ComplianceFlag {
    /** id of the Clause this flag refers to */
    clauseId: string;
    /** Category label of the referenced clause, duplicated for display convenience */
    clauseCategory: string;
    /** e.g. "Indian Contract Act, 1872" */
    statute: string;
    /** e.g. "Section 27" */
    section: string;
    /** Plain-English explanation of the compliance issue */
    issue: string;
    /** How serious the compliance problem likely is */
    severity: 'likely_void' | 'likely_unenforceable' | 'caution';
}

export interface RiskSummary {
    red: number;
    yellow: number;
    green: number;
    total: number;
}

export interface NegotiationSuggestion {
    original: string;
    suggestedRedline: string;
    rationale: string;
}

export interface MarketComparison {
    benchmark: 'stricter_than_market' | 'typical_for_market' | 'looser_than_market';
    explanation: string;
    typicalPractice: string;
}

/** Statute reference entry used in legal-reference.ts */
export interface StatuteReference {
    statute: string;
    section: string;
    description: string;
    /** clause categories this statute reference is relevant to */
    relevantCategories: string[];
}

/** Per-contract-type configuration — the ONLY thing that changes per vertical */
export interface ContractTypeConfig {
    id: ContractType;
    label: string;
    /** Clause categories the engine should look out for in this contract type */
    categories: { id: string; label: string; description: string }[];
    /** What "risky" typically means for this contract type, fed into the LLM prompt */
    riskGuidance: string;
    /** Statutory references to cross-check flagged clauses against */
    statutes: StatuteReference[];
    /** Typical parties, for negotiate_suggestions leverage awareness */
    parties: string[];
}
