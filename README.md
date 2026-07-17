# ClauseMCP — A Universal Contract Intelligence Engine

**One MCP server. One shared clause-analysis engine. Any contract type.**

## The Problem

Reviewing contracts — legal agreements, employment offers, brand/influencer deals, vendor NDAs — is slow, expensive, and inconsistent. Most people (freelancers, influencers, small business owners, employees) sign contracts without understanding which clauses are risky, unfair, or even legally unenforceable in their jurisdiction. Lawyers are expensive and slow; generic AI chat is unstructured and doesn't reliably flag risk in a consistent, auditable way.

## The Core Insight

Instead of building three separate narrow tools — one for legal contracts, one for influencer brand deals, one for generic risk flagging — this project builds **one MCP server with a shared clause-analysis engine**, where the **contract type is just a parameter**, not a separate codebase.

This is a stronger architecture than three bolted-together demos because:
- The extraction, classification, risk-scoring, and negotiation logic is **shared** across all contract types.
- Only a small **config object per contract type** (legal, employment, brand/influencer, vendor/NDA) changes — which clause categories matter, what "risky" means for that category, and which statutes apply.
- Adding a new contract type later (e.g. lease agreements, freelance SOWs) means adding one config file, not rebuilding the pipeline.

## What It Does

ClauseMCP exposes a set of MCP tools that any MCP-compatible client (Claude, NitroStudio, a custom chat UI) can call:

| Tool | Purpose |
|---|---|
| `analyze_clauses` | Extracts every distinct clause from contract text, classifies it into a category (termination, indemnity, IP, payment, exclusivity, non-compete, liability, auto-renewal, etc.), and assigns a risk level (red/yellow/green) with a plain-English reason. |
| `check_legal_compliance` | Cross-checks flagged clauses against real Indian statutory law — Indian Contract Act 1872 (Sections 23, 27, 28), Consumer Protection Act 2019, POSH Act 2013, IT Act 2000 — depending on contract type, and flags clauses that are likely void or unenforceable, citing the specific section. |
| `negotiate_suggestions` *(stretch)* | Given a flagged clause and which party the user represents (e.g. influencer vs brand, employee vs employer), suggests redline/counter-language aware of typical leverage imbalance. |
| `compare_to_market` *(stretch)* | Benchmarks a clause against typical market norms for that contract type (e.g. "this NDA clause is stricter than typical"). |

All four tools run through the **same underlying engine** — clause segmentation → classification → risk scoring — configured differently per `contract_type`. The legal-reference knowledge base and risk heuristics are the only things that change per vertical.

## Why "Indian Law" and not "the Constitution"

An earlier version of this idea considered checking clauses against the Indian Constitution. That's legally imprecise — the Constitution binds the *state*, not private contracts between two individuals or companies. The accurate and more impressive framing is checking clauses against the **Indian Contract Act, 1872** (especially Section 27 on restraint of trade, which is directly relevant to non-compete clauses — a huge pain point in employment and vendor contracts), the **Consumer Protection Act, 2019** (unfair contract terms), the **POSH Act, 2013** (employment), and the **IT Act, 2000** (data clauses in NDAs). This produces concrete, defensible output like *"this non-compete clause is likely void under Section 27, Indian Contract Act"* instead of a vague constitutional claim.

All compliance output is explicitly labeled **informational, not legal advice**.

## Architecture

```
┌─────────────────────────────────────────────┐
│              MCP Client (any)                │
│   Claude / NitroStudio / custom chat UI       │
└───────────────────┬───────────────────────────┘
                    │ MCP protocol
┌───────────────────▼───────────────────────────┐
│              ClauseMCP Server                  │
│              (NitroStack / TypeScript)         │
│                                                 │
│  ┌───────────────────────────────────────┐    │
│  │         Shared Clause Engine           │    │
│  │  clause extraction → classification    │    │
│  │  → risk scoring → (optional) negotiate │    │
│  └───────────────────────────────────────┘    │
│                    │                            │
│      ┌─────────────┼─────────────┐             │
│      ▼             ▼             ▼             │
│  legal.config  employment.config  ...          │
│  (clause categories + risk rules + law refs     │
│   per contract type — the ONLY thing that       │
│   changes between verticals)                    │
│                                                 │
│  Tools: analyze_clauses, check_legal_compliance │
│  Widget: risk-card (React, renders inline)      │
└─────────────────────────────────────────────────┘
```

## Tech Stack

- **Framework**: NitroStack (TypeScript, decorator-driven MCP framework — `@Tool`, `@Module`, `@Widget`, DI container)
- **Model**: Gemini (`gemini-2.5-flash` by default, configurable via `GEMINI_MODEL`) via the Gemini API, called from inside the tools for clause extraction, classification, and legal cross-checking
- **Validation**: Zod schemas on every tool input
- **UI**: NitroStack `@Widget` React components rendering inline risk cards (red/yellow/green clause list with reasons), plus NitroStudio for local testing and NitroChat for a white-label chat frontend
- **Deployment**: NitroCloud (from-repo deploy)

## Project Structure

```
src/
  app.module.ts
  modules/
    clause/
      clause.module.ts       // registers ClauseTools
      clause.tools.ts        // analyze_clauses, check_legal_compliance
      clause.types.ts        // shared TS interfaces
      legal-reference.ts     // per-contract-type Indian law reference data
  widgets/
    risk-card.tsx            // React widget rendering clause risk cards
  health/
    system.health.ts
```

## Contract Types Supported (v1)

- `legal` — general legal/commercial agreements
- `employment` — offer letters, employment contracts
- `influencer` — brand/influencer collaboration deals
- `vendor_nda` — vendor agreements and NDAs

Each is a config entry, not a separate tool — this is the architectural pitch in one sentence: **the engine doesn't know or care what kind of contract it's looking at; the config does.**

## Roadmap / Stretch Goals

- [ ] `negotiate_suggestions` tool — redline generation aware of party leverage
- [ ] `compare_to_market` — clause benchmarking against typical norms
- [ ] Contract-type auto-detection (skip manual selection)
- [ ] Multi-jurisdiction support beyond India
- [ ] Before/after redline diff view in the widget UI
- [ ] Auth (JWT/API key) via NitroStack `@UseGuards` for a production-ready story

## Disclaimer

ClauseMCP is a hackathon prototype. Legal compliance output is informational only and does not constitute legal advice. Always consult a qualified lawyer before acting on flagged clauses.

## Demo Script (for judges)

1. Show one contract type end to end: paste a sample employment contract → `analyze_clauses` → risk card widget renders.
2. Run `check_legal_compliance` on the same contract → show a non-compete clause flagged as likely void under Section 27.
3. Switch `contract_type` to `influencer` on a different sample → **same tool, same code path**, different config — this is the moment that proves the architecture.
4. Close with the one-line pitch: *"Three demos become one engine — the contract type is a parameter, not a product."*
