import { describe, expect, test } from 'bun:test';
import { hasImplicitThinking, splitLfmReasoning } from '../src/core/streaming/reasoning.ts';
import { collectChunks } from '../src/core/streaming/sse.ts';
import type { ChatChunk } from '../src/core/providers/provider.ts';

async function result(text: string) {
  return collectChunks(splitLfmReasoning((async function* () {
    for (const char of text) yield { type: 'content' as const, text: char };
  })()));
}

describe('LFM2.5-24B-A2B reasoning', () => {
  test('recognizes namespaced, quantized and abbreviated model names', () => {
    for (const model of ['local/LiquidAI/LFM2.5-24B-A2B', 'lfm2.5-24-a2b', 'LFM2.5-24B-A2B-GGUF:Q4_K_M']) expect(hasImplicitThinking(model)).toBeTrue();
    expect(hasImplicitThinking('LFM2-24B-A2B')).toBeFalse();
    expect(hasImplicitThinking('LFM2.5-1.2B-Instruct')).toBeFalse();
  });

  test.each(['<think>', ''])('separates reasoning with %s prefill and split closing tags', async opener => {
    const { content, reasoning } = await result(`${opener}Alternative: no, circular! Let me write the files.</think>[read(path='main.py')]`);
    expect(reasoning).toBe('Alternative: no, circular! Let me write the files.');
    expect(content).toBe("[read(path='main.py')]");
  });

  test('preserves an already parsed plain final answer', async () => {
    expect((await result('Done. Tests passed.')).content).toBe('Done. Tests passed.');
    expect((await result('<think>unfinished reasoning')).content).toBe('');
  });

  test('does not reclassify content when the server supplies a reasoning channel', async () => {
    const chunks: ChatChunk[] = [{ type: 'reasoning', text: 'private' }, { type: 'content', text: 'Done.' }];
    const response = await collectChunks(splitLfmReasoning((async function* () { yield* chunks; })()));
    expect(response).toMatchObject({ content: 'Done.', reasoning: 'private' });
  });
});
