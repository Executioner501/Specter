/**
 * ClauseMCP Server
 *
 * A universal contract intelligence engine exposed over MCP:
 * - analyze_clauses         extract, classify, and risk-score every clause
 * - check_legal_compliance  cross-check flagged clauses against Indian statutory law
 * - negotiate_suggestions   redline/counter-language suggestions aware of leverage
 * - compare_to_market       benchmark a clause against typical market norms
 *
 * All four tools run through one shared engine (see modules/clause/clause.service.ts);
 * only the per-contract-type config (modules/clause/legal-reference.ts) changes.
 *
 * Model calls are made to the Gemini API (see modules/clause/gemini.service.ts).
 * Set GEMINI_API_KEY in your .env before starting the server.
 */

import 'dotenv/config';
import { McpApplicationFactory } from '@nitrostack/core';
import { AppModule } from './app.module.js';

/**
 * Bootstrap the application
 */
async function bootstrap() {
    // Create and start the MCP server
    const server = await McpApplicationFactory.create(AppModule);
    await server.start();
}

// Start the application
bootstrap().catch((error) => {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
});
