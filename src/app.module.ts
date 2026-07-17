import { McpApp, Module, ConfigModule } from '@nitrostack/core';
import { ClauseModule } from './modules/clause/clause.module.js';

/**
 * Root Application Module
 *
 * ClauseMCP — a universal contract intelligence engine.
 * One shared clause-analysis engine (extraction -> classification ->
 * risk scoring -> compliance / negotiation / market comparison), configured
 * per contract type (legal, employment, influencer, vendor_nda) via
 * modules/clause/legal-reference.ts.
 */
@McpApp({
    module: AppModule,
    server: {
        name: 'clause-mcp',
        version: '1.0.0',
    },
    logging: {
        level: 'info',
    },
})
@Module({
    name: 'clause-mcp',
    description: 'Universal contract clause-analysis engine — one MCP server, any contract type',
    imports: [
        ConfigModule.forRoot(),
        ClauseModule,
    ],
})
export class AppModule { }
