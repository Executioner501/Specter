import type { ContractType, ContractTypeConfig } from './clause.types.js';

/**
 * Per-contract-type configuration for the shared clause engine.
 *
 * IMPORTANT: This is the ONLY thing that changes between contract types.
 * The extraction -> classification -> risk-scoring -> compliance pipeline
 * in clause.service.ts is completely shared. Adding a new contract type
 * (e.g. "lease") means adding one more entry here, not a new pipeline.
 *
 * Legal grounding: we deliberately check clauses against the Indian
 * Contract Act 1872, Consumer Protection Act 2019, POSH Act 2013, and
 * IT Act 2000 — NOT the Constitution, which binds the state and does not
 * govern private contracts between individuals/companies.
 */

const CONTRACT_ACT_1872_27: import('./clause.types.js').StatuteReference = {
    statute: 'Indian Contract Act, 1872',
    section: 'Section 27',
    description:
        'Every agreement by which anyone is restrained from exercising a lawful profession, trade, or business is void to that extent, subject to narrow exceptions (e.g. sale of goodwill). Directly relevant to non-compete and non-solicitation clauses.',
    relevantCategories: ['non_compete', 'non_solicitation', 'exclusivity'],
};

const CONTRACT_ACT_1872_23: import('./clause.types.js').StatuteReference = {
    statute: 'Indian Contract Act, 1872',
    section: 'Section 23',
    description:
        'The consideration or object of an agreement is unlawful if it is forbidden by law, is of a nature that would defeat the provisions of any law, is fraudulent, involves injury to a person or property, or is regarded as immoral or against public policy. Used to flag one-sided or unconscionable clauses.',
    relevantCategories: ['indemnity', 'liability', 'termination', 'payment', 'ip', 'ip_assignment', 'ip_usage_rights'],
};

const CONTRACT_ACT_1872_28: import('./clause.types.js').StatuteReference = {
    statute: 'Indian Contract Act, 1872',
    section: 'Section 28',
    description:
        'Agreements that absolutely restrict a party from enforcing their legal rights through ordinary legal proceedings, or that limit the time within which they may enforce their rights, are void to that extent. Relevant to dispute-resolution, arbitration, and limitation clauses.',
    relevantCategories: ['dispute_resolution', 'arbitration', 'termination'],
};

const CONSUMER_PROTECTION_2019: import('./clause.types.js').StatuteReference = {
    statute: 'Consumer Protection Act, 2019',
    section: 'Section 2(46) — Unfair Contract Terms',
    description:
        'Defines "unfair contract" as one that causes significant change in the rights of a consumer, including terms requiring excessive security deposits, disproportionate penalties for breach, unilateral termination without reasonable cause, or unilateral variation of terms. Relevant to consumer-facing commercial and influencer/brand agreements.',
    relevantCategories: ['termination', 'auto_renewal', 'payment', 'liability', 'content_approval'],
};

const POSH_ACT_2013: import('./clause.types.js').StatuteReference = {
    statute: 'Sexual Harassment of Women at Workplace (Prevention, Prohibition and Redressal) Act, 2013',
    section: 'Section 19',
    description:
        'Requires every employer to provide a safe working environment, display consequences of sexual harassment, and constitute an Internal Committee. Employment contracts silent on POSH mechanisms, or that route harassment complaints solely through NDAs/confidentiality clauses, are flagged.',
    relevantCategories: ['confidentiality', 'benefits', 'termination'],
};

const IT_ACT_2000: import('./clause.types.js').StatuteReference = {
    statute: 'Information Technology Act, 2000',
    section: 'Section 43A',
    description:
        'A body corporate handling sensitive personal data that is negligent in maintaining reasonable security practices, causing wrongful loss, is liable to pay compensation. Relevant to data-handling and confidentiality clauses in NDAs and vendor agreements.',
    relevantCategories: ['confidentiality', 'data_protection', 'liability'],
};

export const CONTRACT_CONFIGS: Record<ContractType, ContractTypeConfig> = {
    legal: {
        id: 'legal',
        label: 'General Legal / Commercial Agreement',
        categories: [
            { id: 'termination', label: 'Termination', description: 'Conditions under which either party can end the agreement' },
            { id: 'indemnity', label: 'Indemnity', description: 'Who bears liability for third-party claims or losses' },
            { id: 'ip', label: 'Intellectual Property', description: 'Ownership and licensing of IP created or used under the agreement' },
            { id: 'payment', label: 'Payment', description: 'Payment terms, schedules, penalties, and interest' },
            { id: 'liability', label: 'Liability', description: 'Caps or exclusions on damages either party can claim' },
            { id: 'dispute_resolution', label: 'Dispute Resolution', description: 'Arbitration, jurisdiction, and governing law' },
            { id: 'confidentiality', label: 'Confidentiality', description: 'Handling of confidential or proprietary information' },
            { id: 'force_majeure', label: 'Force Majeure', description: 'Excuse from performance due to events beyond control' },
            { id: 'auto_renewal', label: 'Auto-Renewal', description: 'Automatic contract renewal / evergreen terms' },
        ],
        riskGuidance:
            'Flag clauses red if they impose one-sided indemnity, uncapped liability on one party only, silent/automatic renewal with no easy opt-out, or unilateral termination rights favoring only one side. Flag yellow for ambiguous payment timelines, vague IP ownership, or one-sided dispute resolution venue. Green for balanced, mutual, clearly-defined terms.',
        statutes: [CONTRACT_ACT_1872_23, CONTRACT_ACT_1872_27, CONTRACT_ACT_1872_28, CONSUMER_PROTECTION_2019],
        parties: ['party_a', 'party_b', 'client', 'vendor'],
    },

    employment: {
        id: 'employment',
        label: 'Employment / Offer Letter',
        categories: [
            { id: 'termination', label: 'Termination', description: 'Notice periods, cause vs. no-cause termination, severance' },
            { id: 'non_compete', label: 'Non-Compete', description: 'Restriction on working for competitors after leaving' },
            { id: 'non_solicitation', label: 'Non-Solicitation', description: 'Restriction on soliciting clients/employees after leaving' },
            { id: 'ip_assignment', label: 'IP Assignment', description: 'Assignment of work-created IP to the employer' },
            { id: 'compensation', label: 'Compensation', description: 'Salary structure, bonuses, and deductions' },
            { id: 'benefits', label: 'Benefits', description: 'Leave, insurance, and other statutory or discretionary benefits' },
            { id: 'confidentiality', label: 'Confidentiality', description: 'Handling of company confidential information' },
            { id: 'arbitration', label: 'Arbitration', description: 'Mandatory dispute forum and waiver of court remedies' },
            { id: 'probation', label: 'Probation', description: 'Probation length and conditions for confirmation' },
        ],
        riskGuidance:
            'Flag clauses red if they impose a broad post-employment non-compete restricting the employee from working in the same industry anywhere with no geographic/time limit, or unpaid indefinite non-competes, or clauses making salary deductions for undefined "damages". Flag yellow for long/unclear notice periods, broad IP assignment covering personal projects, or vague probation-extension language. Green for narrowly-scoped, time-bound, mutually fair terms.',
        statutes: [CONTRACT_ACT_1872_27, CONTRACT_ACT_1872_23, POSH_ACT_2013, CONTRACT_ACT_1872_28],
        parties: ['employee', 'employer'],
    },

    influencer: {
        id: 'influencer',
        label: 'Brand / Influencer Collaboration Deal',
        categories: [
            { id: 'exclusivity', label: 'Exclusivity', description: 'Restriction on working with competing brands' },
            { id: 'payment', label: 'Payment', description: 'Fee structure, milestones, and late-payment terms' },
            { id: 'ip_usage_rights', label: 'IP / Usage Rights', description: 'How long and where the brand can reuse the influencer\'s content' },
            { id: 'content_approval', label: 'Content Approval', description: 'Revision rounds and brand approval rights over content' },
            { id: 'termination', label: 'Termination', description: 'Conditions under which either party can exit the deal' },
            { id: 'non_disparagement', label: 'Non-Disparagement', description: 'Restriction on the influencer criticizing the brand' },
            { id: 'auto_renewal', label: 'Auto-Renewal', description: 'Automatic renewal of the collaboration term' },
            { id: 'indemnity', label: 'Indemnity', description: 'Who bears liability if content triggers claims (defamation, IP, etc.)' },
        ],
        riskGuidance:
            'Flag clauses red if exclusivity extends far beyond the campaign period with no extra pay, if usage rights are perpetual/unlimited ("in perpetuity, worldwide, all media") for a one-off fee, if payment is contingent on vague "performance" metrics not defined in the contract, or if indemnity is one-sided against the influencer. Flag yellow for unlimited revision rounds with no cap, unclear payment timelines, or vague non-disparagement scope. Green for time-boxed exclusivity, capped usage rights with renewal fees, and clear payment milestones.',
        statutes: [CONTRACT_ACT_1872_27, CONSUMER_PROTECTION_2019, CONTRACT_ACT_1872_23],
        parties: ['influencer', 'brand'],
    },

    vendor_nda: {
        id: 'vendor_nda',
        label: 'Vendor Agreement / NDA',
        categories: [
            { id: 'confidentiality', label: 'Confidentiality', description: 'Scope and duration of confidentiality obligations' },
            { id: 'data_protection', label: 'Data Protection', description: 'Handling, storage, and security of shared data' },
            { id: 'ip', label: 'Intellectual Property', description: 'Ownership of deliverables and background IP' },
            { id: 'liability', label: 'Liability', description: 'Caps or exclusions on damages, especially for data breaches' },
            { id: 'termination', label: 'Termination', description: 'Conditions and notice for ending the vendor relationship' },
            { id: 'indemnity', label: 'Indemnity', description: 'Who bears liability for third-party claims' },
            { id: 'non_compete', label: 'Non-Compete', description: 'Restriction on the vendor working with competitors' },
            { id: 'auto_renewal', label: 'Auto-Renewal', description: 'Automatic renewal of the vendor term' },
        ],
        riskGuidance:
            'Flag clauses red if confidentiality is perpetual/indefinite with no carve-outs (e.g. independently developed info, publicly available info), if data-handling terms are silent on security practices required under Indian law, or if liability is uncapped on the smaller party (typically the vendor). Flag yellow for vague deliverable-IP ownership or auto-renewal with a short opt-out window. Green for time-bound confidentiality with standard carve-outs and mutual, capped liability.',
        statutes: [IT_ACT_2000, CONTRACT_ACT_1872_27, CONTRACT_ACT_1872_23, CONSUMER_PROTECTION_2019],
        parties: ['vendor', 'client'],
    },
};

export function getContractConfig(contractType: ContractType): ContractTypeConfig {
    const config = CONTRACT_CONFIGS[contractType];
    if (!config) {
        throw new Error(`Unknown contract_type: ${contractType}`);
    }
    return config;
}
