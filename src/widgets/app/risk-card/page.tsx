'use client';

import { useTheme, useWidgetState, useMaxHeight, useWidgetSDK } from '@nitrostack/widgets';
import { ClauseCard, type Clause, type ComplianceFlag } from '../../components/ClauseCard';
import { ScrollText, ShieldAlert, AlertTriangle, CheckCircle2 } from 'lucide-react';

// Disable static generation - this is a dynamic widget
export const dynamic = 'force-dynamic';

interface WidgetData {
    mode: 'analysis' | 'compliance';
    contractType: string;
    contractTypeLabel: string;
    clauses: Clause[];
    riskSummary: { red: number; yellow: number; green: number; total: number };
    complianceFlags?: ComplianceFlag[];
    disclaimer: string;
}

type FilterTab = 'all' | 'red' | 'yellow' | 'green';

export default function RiskCardWidget() {
    const theme = useTheme();
    const maxHeight = useMaxHeight();
    const isDark = theme === 'dark';

    const { isReady, getToolOutput, callTool } = useWidgetSDK();
    const data = getToolOutput<WidgetData>();

    const [state, setState] = useWidgetState<{ filter: FilterTab }>(() => ({ filter: 'all' }));
    const filter = state?.filter || 'all';

    if (!data) {
        return (
            <div style={{ padding: '40px', textAlign: 'center', color: isDark ? '#fff' : '#000' }}>
                {isReady ? 'Waiting for contract analysis…' : 'Connecting to host…'}
            </div>
        );
    }

    if (!data.clauses || !Array.isArray(data.clauses)) {
        return (
            <div style={{ padding: '40px', textAlign: 'center', color: isDark ? '#fff' : '#000' }}>
                Error: no clauses to display.
            </div>
        );
    }

    const flagsByClause = new Map<string, ComplianceFlag[]>();
    (data.complianceFlags || []).forEach(f => {
        const list = flagsByClause.get(f.clauseId) || [];
        list.push(f);
        flagsByClause.set(f.clauseId, list);
    });

    const filteredClauses = filter === 'all' ? data.clauses : data.clauses.filter(c => c.riskLevel === filter);

    const handleNegotiate = async (clause: Clause) => {
        try {
            const response: any = await callTool('negotiate_suggestions', {
                contractType: data.contractType,
                clauseText: clause.text,
                category: clause.category,
                representing: inferOtherParty(data.contractType),
            });
            const suggestion = response?.suggestion || response?.result?.suggestion;
            if (suggestion) {
                return { suggestedRedline: suggestion.suggestedRedline, rationale: suggestion.rationale };
            }
            return null;
        } catch (err) {
            return null;
        }
    };

    return (
        <div
            style={{
                background: isDark ? '#0a0a0a' : '#f9fafb',
                minHeight: '400px',
                maxHeight: maxHeight || '640px',
                overflow: 'auto',
            }}
        >
            {/* Header */}
            <div
                style={{
                    background: isDark ? '#1a1a1a' : '#ffffff',
                    borderBottom: `1px solid ${isDark ? '#333' : '#e5e7eb'}`,
                    padding: '14px 16px',
                    position: 'sticky',
                    top: 0,
                    zIndex: 10,
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <ScrollText size={18} color={isDark ? '#fff' : '#111'} />
                    <h1 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: isDark ? '#fff' : '#111' }}>
                        {data.mode === 'compliance' ? 'Legal Compliance Check' : 'Clause Risk Analysis'}
                    </h1>
                </div>
                <p style={{ margin: '0 0 10px 0', fontSize: '12px', color: isDark ? '#999' : '#666' }}>
                    {data.contractTypeLabel} • {data.riskSummary.total} clause{data.riskSummary.total !== 1 ? 's' : ''} found
                    {data.complianceFlags ? ` • ${data.complianceFlags.length} compliance flag${data.complianceFlags.length !== 1 ? 's' : ''}` : ''}
                </p>

                {/* Filter tabs */}
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <FilterChip label="All" count={data.riskSummary.total} active={filter === 'all'} color={isDark ? '#999' : '#374151'} onClick={() => setState({ filter: 'all' })} isDark={isDark} />
                    <FilterChip label="High Risk" icon={ShieldAlert} count={data.riskSummary.red} active={filter === 'red'} color="#dc2626" onClick={() => setState({ filter: 'red' })} isDark={isDark} />
                    <FilterChip label="Caution" icon={AlertTriangle} count={data.riskSummary.yellow} active={filter === 'yellow'} color="#d97706" onClick={() => setState({ filter: 'yellow' })} isDark={isDark} />
                    <FilterChip label="Standard" icon={CheckCircle2} count={data.riskSummary.green} active={filter === 'green'} color="#16a34a" onClick={() => setState({ filter: 'green' })} isDark={isDark} />
                </div>
            </div>

            {/* Clause list */}
            <div style={{ padding: '14px 16px' }}>
                {filteredClauses.length === 0 && (
                    <p style={{ textAlign: 'center', fontSize: '13px', color: isDark ? '#888' : '#666', padding: '24px 0' }}>
                        No clauses in this category.
                    </p>
                )}
                {filteredClauses.map(clause => (
                    <ClauseCard
                        key={clause.id}
                        clause={clause}
                        isDark={isDark}
                        complianceFlags={flagsByClause.get(clause.id)}
                        onNegotiate={handleNegotiate}
                    />
                ))}
            </div>

            {/* Disclaimer footer */}
            <div
                style={{
                    padding: '14px 16px 20px',
                    textAlign: 'center',
                    fontSize: '11px',
                    color: isDark ? '#777' : '#9ca3af',
                    borderTop: `1px solid ${isDark ? '#222' : '#e5e7eb'}`,
                }}
            >
                ⚖️ {data.disclaimer}
            </div>
        </div>
    );
}

function inferOtherParty(contractType: string): string {
    switch (contractType) {
        case 'employment':
            return 'employee';
        case 'influencer':
            return 'influencer';
        case 'vendor_nda':
            return 'vendor';
        default:
            return 'the signing party';
    }
}

function FilterChip({
    label,
    count,
    active,
    color,
    onClick,
    isDark,
    icon: Icon,
}: {
    label: string;
    count: number;
    active: boolean;
    color: string;
    onClick: () => void;
    isDark: boolean;
    icon?: any;
}) {
    return (
        <button
            onClick={onClick}
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '11.5px',
                fontWeight: 600,
                padding: '5px 10px',
                borderRadius: '999px',
                border: `1px solid ${active ? color : (isDark ? '#333' : '#e5e7eb')}`,
                background: active ? (isDark ? `${color}22` : `${color}18`) : 'transparent',
                color: active ? color : (isDark ? '#aaa' : '#6b7280'),
                cursor: 'pointer',
            }}
        >
            {Icon && <Icon size={12} />}
            {label} ({count})
        </button>
    );
}
