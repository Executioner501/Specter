import { Module } from '@nitrostack/core';
import { ClauseService } from './clause.service.js';
import { ClauseTools } from './clause.tools.js';
import { GeminiService } from './gemini.service.js';

@Module({
    name: 'clause',
    description: 'Universal contract clause-analysis engine (legal, employment, influencer, vendor/NDA)',
    controllers: [ClauseTools],
    providers: [ClauseService, GeminiService],
})
export class ClauseModule { }
