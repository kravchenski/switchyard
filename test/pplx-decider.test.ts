import { describe, expect, test } from 'bun:test';

import { askPplxDecider, PPLX_DECIDER } from '../src/core/decisions/pplx.ts';

describe('Perplexity Decider', () => {
  test('sends the state as text, asks yes/no questions as noul and maps the answers back', async () => {
    let sent: { url: string; body: Record<string, any>; auth: string | null } | undefined;
    const fetchFn = (async (url: string, init: RequestInit) => {
      sent = { url, body: JSON.parse(String(init.body)), auth: new Headers(init.headers).get('authorization') };
      return Response.json({
        model: 'pplx-decider-v1.3',
        answers: {
          deck: { type: 'noul', noul: 0.9 },
          web: { type: 'noul', noul: 0.2 },
          tool: { type: 'choice', choice: 'browser', confidence: 0.8, probabilities: { browser: 0.9, code: 0.1 } },
        },
      });
    }) as unknown as typeof fetch;
    const answers = await askPplxDecider({
      state: { request: 'Open the pricing page' },
      questions: {
        deck: { type: 'noul', instructions: 'Is it a deck?' },
        web: { type: 'boolean', instructions: 'Does it need the web?' },
        tool: { type: 'choice', instructions: 'Which tool?', criteria: { browser: 'web pages', code: 'code' } },
      },
    }, { key: () => 'nv-key', fetch: fetchFn });
    expect(sent!.url).toBe('https://integrate.api.nvidia.com/v1/decisions');
    expect(sent!.auth).toBe('Bearer nv-key');
    expect(sent!.body.model).toBe(PPLX_DECIDER);
    expect(sent!.body.state).toBe('Open the pricing page');
    expect(sent!.body.questions.web).toEqual({ type: 'noul', instructions: 'Does it need the web?' });
    expect(answers.deck).toEqual({ type: 'noul', noul: 0.9, confidence: 0.9 });
    expect(answers.web).toEqual({ type: 'boolean', boolean: false, probability: 0.2 });
    expect(answers.tool).toEqual({ type: 'choice', choice: 'browser', confidence: 0.8, probabilities: { browser: 0.9, code: 0.1 } });
  });

  test('fails without a key, on an error status and on a missing answer', async () => {
    const request = { state: { a: 1 }, questions: { q: { type: 'noul' as const, instructions: 'q?' } } };
    await expect(askPplxDecider(request, { key: () => undefined })).rejects.toThrow('NVIDIA API key');
    const rejected = (async () => Response.json({ error: { message: 'input rejected' } }, { status: 422 })) as unknown as typeof fetch;
    await expect(askPplxDecider(request, { key: () => 'k', fetch: rejected })).rejects.toThrow('input rejected');
    const empty = (async () => Response.json({ answers: {} })) as unknown as typeof fetch;
    await expect(askPplxDecider(request, { key: () => 'k', fetch: empty })).rejects.toThrow('no answer for q');
  });
});
