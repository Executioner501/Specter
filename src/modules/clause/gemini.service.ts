import { Injectable } from '@nitrostack/core';

/**
 * Thin wrapper around the Gemini API's generateContent REST endpoint.
 *
 * ClauseMCP calls Gemini (instead of the Anthropic API) from inside its
 * tools to do clause extraction, classification, risk scoring, and legal
 * cross-checking. Only this service needs to change if you ever swap
 * model providers again — the rest of the engine only calls
 * `generateJson(...)`.
 *
 * Requires GEMINI_API_KEY to be set in the environment (see .env.example).
 * Optionally override the model with GEMINI_MODEL (defaults to
 * "gemini-2.5-flash").
 */
@Injectable()
export class GeminiService {
    private readonly apiKey = process.env.GEMINI_API_KEY;
    private readonly model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    private readonly baseUrl = 'https://generativelanguage.googleapis.com/v1beta/models';

    /**
     * Calls Gemini and asks it to return strict JSON, then parses and
     * returns it. Throws a descriptive error if the key is missing, the
     * request fails, or the response isn't valid JSON.
     */
    async generateJson<T = any>(prompt: string, opts?: { temperature?: number }): Promise<T> {
        if (!this.apiKey) {
            throw new Error(
                'GEMINI_API_KEY is not set. Add GEMINI_API_KEY=<your key> to your .env file ' +
                '(get a key at https://aistudio.google.com/apikey) and restart the server.',
            );
        }

        const url = `${this.baseUrl}/${this.model}:generateContent?key=${this.apiKey}`;

        const body = {
            contents: [
                {
                    role: 'user',
                    parts: [{ text: prompt }],
                },
            ],
            generationConfig: {
                temperature: opts?.temperature ?? 0.2,
                responseMimeType: 'application/json',
                maxOutputTokens: 65536,
                thinkingConfig: { thinkingBudget: 1024 },
            },
        };

        let response: any;
        try {
            response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });
        } catch (err: any) {
            throw new Error(`Failed to reach Gemini API: ${err?.message || err}`);
        }

        if (!response.ok) {
            const errText = await response.text().catch(() => '');
            throw new Error(`Gemini API error (${response.status}): ${errText || response.statusText}`);
        }

        const data: any = await response.json();

        const finishReason = data?.candidates?.[0]?.finishReason;
        if (finishReason === 'SAFETY') {
            throw new Error('Gemini declined to process this contract text (safety filter). Try shortening or rephrasing it.');
        }
        if (finishReason === 'MAX_TOKENS') {
            throw new Error(
                'Gemini response was truncated (hit maxOutputTokens) before completing — the contract likely produced too many clauses for one call. Consider raising maxOutputTokens further or splitting the contract into sections.',
            );
        }

        const text: string | undefined = data?.candidates?.[0]?.content?.parts
            ?.map((p: any) => p.text)
            .filter(Boolean)
            .join('');

        if (!text) {
            throw new Error('Gemini returned an empty response. Please try again.');
        }

        const cleaned = stripCodeFences(text);

        try {
            return JSON.parse(cleaned) as T;
        } catch (err) {
            throw new Error(`Gemini returned non-JSON output that could not be parsed: ${cleaned.slice(0, 300)}`);
        }
    }
}

/** Defensive strip of ```json ... ``` fences some models still add. */
function stripCodeFences(text: string): string {
    const trimmed = text.trim();
    const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    return fenceMatch ? fenceMatch[1].trim() : trimmed;
}