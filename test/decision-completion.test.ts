import { describe, expect, test } from 'bun:test';
import { decisionBudget, DecisionCompletion } from '../src/core/decisions/completion.ts';
import { decisionMessages, readDecisionAnswers, readDecisionRequest } from '../src/core/decisions/engine.ts';
import type { ChatChunk, ProviderStream } from '../src/core/providers/provider.ts';

const request = readDecisionRequest({ state: { task: 'fix the tests' }, questions: { keep: { type: 'noul', instructions: 'Keep the test output?' } } });
const messages = decisionMessages(request);
const read = (text: string) => readDecisionAnswers(request, text);
const reply = (text = '{"keep":0.9}'): ProviderStream => ({ chunks: (async function* () { yield { type: 'content', text } as ChatChunk; })() });
const stalled = (signal: AbortSignal) => new Promise<never>((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true }));

describe('fast decisions', () => {
  test('reserves thinking tokens only when all available candidates need reasoning', async () => {
    const thinks = (model: string) => model === 'lfm';
    expect(decisionBudget(['fast', 'lfm'], thinks)).toEqual({});
    expect(decisionBudget([], thinks)).toEqual({});
    const budget = decisionBudget(['lfm'], thinks);
    expect(budget).toEqual({ timeoutMs: 30_000, reasoningTokens: 1024 });
    let sentBudget = 0;
    const runner = new DecisionCompletion(async (_model, _messages, _signal, maxTokens) => {
      sentBudget = maxTokens;
      return reply();
    });
    await runner.complete(['lfm'], messages, read, budget);
    expect(sentBudget).toBe(1280);
  });
  test('hedges a stalled connection and aborts the loser as soon as valid JSON wins', async () => {
    const started: string[] = [];
    let firstSignal: AbortSignal | undefined;
    const runner = new DecisionCompletion(async (model, _messages, signal) => {
      started.push(model);
      if (model === 'stalled') { firstSignal = signal; return stalled(signal); }
      return reply();
    }, { hedgeMs: 10, timeoutMs: 500 });
    const result = await runner.complete(['stalled', 'fast'], messages, read);
    expect(started).toEqual(['stalled', 'fast']);
    expect(result).toMatchObject({ model: 'fast', answers: { keep: { noul: 0.9 } } });
    expect(firstSignal!.aborted).toBeTrue();
  });

  test('starts the deadline before opening the provider connection', async () => {
    let signal: AbortSignal | undefined;
    const runner = new DecisionCompletion(async (_model, _messages, context) => { signal = context; return stalled(context); }, { timeoutMs: 15 });
    await expect(runner.complete(['stalled'], messages, read)).rejects.toThrow('deadline exceeded');
    expect(signal!.aborted).toBeTrue();
  });

  test('bounds a stream that sends reasoning forever without answering', async () => {
    let signal: AbortSignal | undefined;
    const runner = new DecisionCompletion(async (_model, _messages, context) => {
      signal = context;
      return { chunks: (async function* (): AsyncGenerator<ChatChunk> {
        yield { type: 'reasoning', text: 'thinking' };
        await stalled(context);
      })() };
    }, { timeoutMs: 15 });
    await expect(runner.complete(['thinking'], messages, read)).rejects.toThrow('deadline exceeded');
    expect(signal!.aborted).toBeTrue();
  });

  test('rejects missing and malformed probabilities and immediately tries the next candidate', async () => {
    const started: string[] = [];
    const runner = new DecisionCompletion(async model => {
      started.push(model);
      return reply(model === 'missing' ? '{}' : model === 'invalid' ? '{"keep":"unknown"}' : undefined);
    }, { hedgeMs: 10_000 });
    const result = await runner.complete(['missing', 'invalid', 'valid'], messages, read);
    expect(result.model).toBe('valid');
    expect(started).toEqual(['missing', 'invalid', 'valid']);
  });

  test('coalesces identical in-flight requests and caches only validated results', async () => {
    let calls = 0;
    const runner = new DecisionCompletion(async () => { calls++; return reply(); });
    const [a, b] = await Promise.all([runner.complete(['fast'], messages, read), runner.complete(['fast'], messages, read)]);
    expect(a).toEqual(b);
    await runner.complete(['fast'], messages, read);
    expect(calls).toBe(1);
    await runner.complete(['other'], messages, read);
    expect(calls).toBe(2);
  });

  test('does not cache failures', async () => {
    let calls = 0;
    const runner = new DecisionCompletion(async () => { calls++; return reply(calls === 1 ? '{}' : undefined); });
    await expect(runner.complete(['fast'], messages, read)).rejects.toThrow('Missing decision answer');
    expect((await runner.complete(['fast'], messages, read)).answers.keep).toMatchObject({ noul: 0.9 });
    expect(calls).toBe(2);
  });

  test('stops generation at complete JSON instead of consuming trailing explanations', async () => {
    let closed = false;
    let extra = false;
    let sentBudget = 0;
    const runner = new DecisionCompletion(async (_model, _messages, _signal, maxTokens) => {
      sentBudget = maxTokens;
      return { chunks: (async function* (): AsyncGenerator<ChatChunk> {
        try {
          for (const char of '{"keep":0.9}') yield { type: 'content', text: char };
          extra = true;
          yield { type: 'content', text: 'Let me explain in detail...' };
        } finally { closed = true; }
      })() };
    });
    await runner.complete(['fast'], messages, read);
    expect(extra).toBeFalse();
    expect(closed).toBeTrue();
    expect(sentBudget).toBe(256);
  });

  test('respects an explicitly selected model and rejects an empty candidate list', async () => {
    const runner = new DecisionCompletion(async () => reply());
    expect((await runner.complete(['selected'], messages, read)).model).toBe('selected');
    await expect(runner.complete([], messages, read)).rejects.toThrow('No API model');
  });
});
