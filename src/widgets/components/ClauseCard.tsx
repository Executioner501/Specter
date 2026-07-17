'use client';

import { useState } from 'react';
import { AlertTriangle, ShieldAlert, CheckCircle2, Gavel, ChevronDown, ChevronUp, Loader2 } from 'lucide-react';

export type RiskLevel = 'red' | 'yellow' | 'green';

export interface Clause {
    id: string;
    text: string;
    category: string;
    categoryLabel: string;
    riskLevel: RiskLevel;
    reason: string;
}

export interface ComplianceFlag {
    clauseId: string;
    clauseCategory: string;
    statute: string;
    section: string;
    issue: string;
    severity: 'likely_void' | 'likely_unenforceable' | 'caution';
}

const RISK_META: Record<RiskLevel, { color: string; bg: string; bgDark: string; icon: any; label: string }> = {
    red: { color: '#dc2626', bg: '#fef2f2', bgDark: '#2a1414', icon: ShieldAlert, label: 'High Risk' },
    yellow: { color: '#d97706', bg: '#fffbeb', bgDark: '#2a2210', icon: AlertTriangle, label: 'Caution' },
    green: { color: '#16a34a', bg: '#f0fdf4', bgDark: '#0f2318', icon: CheckCircle2, label: 'Standard' },
};

interface ClauseCardProps {
    clause: Clause;
    isDark: boolean;
    complianceFlags?: ComplianceFlag[];
    onNegotiate?: (clause: Clause) => Promise<{ suggestedRedline: string; rationale: string } | null>;
}

export function ClauseCard({ clause, isDark, complianceFlags, onNegotiate }: ClauseCardProps) {
    const [expanded, setExpanded] = useState(false);
    const [negotiating, setNegotiating] = useState(false);
    const [suggestion, setSuggestion] = useState<{ suggestedRedline: string; rationale: string } | null>(null);

    const meta = RISK_META[clause.riskLevel];
    const Icon = meta.icon;
    const isLong = clause.text.length > 180;
    const displayText = expanded || !isLong ? clause.text : clause.text.slice(0, 180) + '…';

    const handleNegotiate = async () => {
        if (!onNegotiate || negotiating) return;
        setNegotiating(true);
        try {
            const result = await onNegotiate(clause);
            setSuggestion(result);
        } finally {
            setNegotiating(false);
        }
    };

    return (
        <div
            style={{
                background: isDark ? '#161616' : '#ffffff',
                border: `1px solid ${isDark ? '#2a2a2a' : '#e5e7eb'}`,
                borderLeft: `4px solid ${meta.color}`,
                borderRadius: '10px',
                padding: '14px 16px',
                marginBottom: '12px',
            }}
        >
            {/* Header row */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', marginBottom: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '11px',
                            fontWeight: 700,
                            color: meta.color,
                            background: isDark ? meta.bgDark : meta.bg,
                            padding: '3px 8px',
                            borderRadius: '999px',
                        }}
                    >
                        <Icon size={12} /> {meta.label}
                    </span>
                    <span
                        style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            color: isDark ? '#aaa' : '#555',
                            background: isDark ? '#222' : '#f3f4f6',
                            padding: '3px 8px',
                            borderRadius: '999px',
                        }}
                    >
                        {clause.categoryLabel}
                    </span>
                </div>
            </div>

            {/* Clause text */}
            <p
                style={{
                    margin: '0 0 8px 0',
                    fontSize: '13.5px',
                    lineHeight: 1.5,
                    color: isDark ? '#e5e5e5' : '#1f2937',
                    fontStyle: 'italic',
                }}
            >
                "{displayText}"
            </p>
            {isLong && (
                <button
                    onClick={() => setExpanded(!expanded)}
                    style={{
                        background: 'none',
                        border: 'none',
                        color: isDark ? '#9ca3af' : '#6b7280',
                        fontSize: '11px',
                        cursor: 'pointer',
                        padding: 0,
                        marginBottom: '8px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '2px',
                    }}
                >
                    {expanded ? <>Show less <ChevronUp size={12} /></> : <>Show full clause <ChevronDown size={12} /></>}
                </button>
            )}

            {/* Reason */}
            <p style={{ margin: '0 0 10px 0', fontSize: '13px', color: isDark ? '#ccc' : '#374151' }}>
                <strong style={{ color: isDark ? '#fff' : '#111' }}>Why: </strong>
                {clause.reason}
            </p>

            {/* Compliance flags */}
            {complianceFlags && complianceFlags.length > 0 && (
                <div
                    style={{
                        background: isDark ? '#241414' : '#fef2f2',
                        border: `1px solid ${isDark ? '#4a1f1f' : '#fecaca'}`,
                        borderRadius: '8px',
                        padding: '10px 12px',
                        marginBottom: '10px',
                    }}
                >
                    {complianceFlags.map((flag, i) => (
                        <div key={i} style={{ marginBottom: i < complianceFlags.length - 1 ? '8px' : 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: '#dc2626', marginBottom: '2px' }}>
                                <Gavel size={13} /> {flag.statute} — {flag.section}
                            </div>
                            <p style={{ margin: 0, fontSize: '12.5px', color: isDark ? '#e5b8b8' : '#7f1d1d' }}>{flag.issue}</p>
                        </div>
                    ))}
                </div>
            )}

            {/* Negotiate action */}
            {onNegotiate && clause.riskLevel !== 'green' && (
                <div>
                    {!suggestion && (
                        <button
                            onClick={handleNegotiate}
                            disabled={negotiating}
                            style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                background: isDark ? '#1f2937' : '#111827',
                                color: '#fff',
                                border: 'none',
                                borderRadius: '7px',
                                padding: '7px 12px',
                                fontSize: '12px',
                                fontWeight: 600,
                                cursor: negotiating ? 'default' : 'pointer',
                                opacity: negotiating ? 0.7 : 1,
                            }}
                        >
                            {negotiating ? <><Loader2 size={13} /> Drafting redline…</> : 'Suggest redline'}
                        </button>
                    )}
                    {suggestion && (
                        <div
                            style={{
                                background: isDark ? '#0f1f14' : '#f0fdf4',
                                border: `1px solid ${isDark ? '#1d3a26' : '#bbf7d0'}`,
                                borderRadius: '8px',
                                padding: '10px 12px',
                                marginTop: '4px',
                            }}
                        >
                            <p style={{ margin: '0 0 6px 0', fontSize: '12px', fontWeight: 700, color: isDark ? '#86efac' : '#166534' }}>
                                Suggested redline
                            </p>
                            <p style={{ margin: '0 0 6px 0', fontSize: '13px', fontStyle: 'italic', color: isDark ? '#e5e5e5' : '#1f2937' }}>
                                "{suggestion.suggestedRedline}"
                            </p>
                            <p style={{ margin: 0, fontSize: '12px', color: isDark ? '#a3d9b1' : '#166534' }}>{suggestion.rationale}</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
