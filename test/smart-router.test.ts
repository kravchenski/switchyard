import { describe, expect, test } from 'bun:test';

import { ProviderError } from '../src/core/providers/errors.ts';
import type { ChatChunk, ChatRequest, Provider } from '../src/core/providers/provider.ts';
import { ProviderRegistry } from '../src/core/providers/registry.ts';
import { chainFor, parseAutoModels, preferredRoute, SmartRouter, type SmartRouterOptions } from '../src/core/router/smart-router.ts';
import { collectChunks } from '../src/core/streaming/sse.ts';

type Behavior = 'ok' | 'fail-open' | 'fail-first-chunk' | 'fail-mid-stream' | 'empty' | 'thinks-only' | 'stall-mid-stream' | 'flaky-unavailable' | 'fail-unavailable';

function provider(id: string, behavior: () => Behavior, available = true, calls: string[] = [], requests: ChatRequest[] = []): Provider {
  return {
    id,
    ownedBy: id,
    supports: model => model.startsWith(`${id}-`),
    listModels: async () => [`${id}-model`],
    capabilities: () => ({ nativeTools: false, reasoning: false, vision: false }),
    health: () => ({ available }),
    async stream(request, options) {
      calls.push(request.model);
      requests.push(request);
      const mode = behavior();
      if (mode === 'fail-open') throw new ProviderError(`${id} limited`, 'rate_limit', 429);
      if (mode === 'fail-unavailable') throw new ProviderError(`${id} warming up`, 'unavailable');
      if (mode === 'flaky-unavailable' && calls.filter(model => model === request.model).length === 1) {
        throw new ProviderError(`${id} warming up`, 'unavailable');
      }
      return {
        chunks: (async function* (): AsyncGenerator<ChatChunk> {
          if (mode === 'fail-first-chunk') throw new Error(`${id} reset`);
          if (mode === 'empty') return;
          if (mode === 'thinks-only') {
            yield { type: 'reasoning', text: 'hmm' };
            return;
          }
          yield { type: 'content', text: `${id}:1 ` };
          if (mode === 'fail-mid-stream') throw new Error(`${id} dropped`);
          if (mode === 'stall-mid-stream') await new Promise((_, reject) => options?.signal?.addEventListener('abort', () => reject(new Error(`${id} aborted`))));
          yield { type: 'content', text: `${id}:2` };
        })(),
      };
    },
  };
}

function setup(behaviors: Record<string, Behavior>, unavailable: string[] = [], options: SmartRouterOptions = {}) {
  let now = 0;
  const calls: string[] = [];
  const requests: ChatRequest[] = [];
  const registry = new ProviderRegistry();
  for (const id of Object.keys(behaviors)) {
    registry.register(provider(id, () => behaviors[id]!, !unavailable.includes(id), calls, requests));
  }
  const router = new SmartRouter(registry, Object.keys(behaviors).map(id => `${id}-model`), () => now, options);
  const open = (model: string) => router.open(model, route => ({ model: route.model, messages: [{ role: 'user', content: 'hi' }] }));
  return { router, calls, requests, open, advance: (ms: number) => { now += ms; } };
}

describe('SmartRouter', () => {
  test('auto uses the first healthy route', async () => {
    const { open, calls } = setup({ a: 'ok', b: 'ok' }, ['a']);
    const routed = await open('auto');
    expect(routed.route.model).toBe('b-model');
    expect(await collectChunks(routed.chunks)).toMatchObject({ content: 'b:1 b:2', reasoning: '' });
    expect(calls).toEqual(['b-model']);
  });

  test('auto falls back when a provider fails to open or before the first chunk', async () => {
    const { open, calls } = setup({ a: 'fail-open', b: 'fail-first-chunk', c: 'ok' });
    const routed = await open('auto');
    expect(routed.route.model).toBe('c-model');
    expect(calls).toEqual(['a-model', 'b-model', 'c-model']);
  });

  test('auto continues on the next route when a reply drops mid-answer', async () => {
    const { open, calls, requests } = setup({ a: 'fail-mid-stream', b: 'ok' });
    const routed = await open('auto');
    expect(await collectChunks(routed.chunks)).toMatchObject({ content: 'a:1 b:1 b:2' });
    expect(calls).toEqual(['a-model', 'b-model']);
    expect(requests[1]!.messages.slice(0, 2)).toEqual([{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'a:1 ' }]);
    expect(requests[1]!.messages[2]).toMatchObject({ role: 'user' });
  });

  test('auto asks the next route when a reply is empty or only thinks', async () => {
    const { open, calls, requests } = setup({ a: 'empty', b: 'thinks-only', c: 'ok' });
    const routed = await open('auto');
    expect(await collectChunks(routed.chunks)).toMatchObject({ content: 'c:1 c:2', reasoning: 'hmm' });
    expect(calls).toEqual(['a-model', 'b-model', 'c-model']);
    expect(requests[2]!.messages).toEqual([{ role: 'user', content: 'hi' }]);
  });

  test('auto continues on the next route when a reply stalls', async () => {
    const { open, calls } = setup({ a: 'stall-mid-stream', b: 'ok' }, [], { firstChunkTimeoutMs: 20 });
    const routed = await open('auto');
    expect(await collectChunks(routed.chunks)).toMatchObject({ content: 'a:1 b:1 b:2' });
    expect(calls).toEqual(['a-model', 'b-model']);
  });

  test('auto keeps the original error when no route is left to continue', async () => {
    const { open } = setup({ a: 'fail-mid-stream' });
    const routed = await open('auto');
    await expect(collectChunks(routed.chunks)).rejects.toThrow('a dropped');
  });

  test('explicit models never continue on another route', async () => {
    const { open, calls } = setup({ a: 'fail-mid-stream', b: 'ok' });
    const routed = await open('a-model');
    await expect(collectChunks(routed.chunks)).rejects.toThrow('a dropped');
    expect(calls).toEqual(['a-model']);
  });

  test('cools down failed providers for auto routing', async () => {
    const behaviors: Record<string, Behavior> = { a: 'fail-open', b: 'ok' };
    const { open, calls, advance } = setup(behaviors);
    await open('auto');
    behaviors.a = 'ok';
    calls.length = 0;
    expect((await open('auto')).route.model).toBe('b-model');
    advance(30_000);
    expect((await open('auto')).route.model).toBe('a-model');
    expect(calls).toEqual(['b-model', 'a-model']);
  });

  test('explicit models never switch providers and keep the original error', async () => {
    const { open, calls } = setup({ a: 'fail-open', b: 'ok' });
    const error = await open('a-model').catch(caught => caught);
    expect(error).toBeInstanceOf(ProviderError);
    expect(error.kind).toBe('rate_limit');
    expect(calls).toEqual(['a-model']);
  });

  test('direct retries once on a transient unavailable error', async () => {
    const { open, calls } = setup({ a: 'flaky-unavailable' });
    const routed = await open('a-model');
    expect(routed.route.model).toBe('a-model');
    expect(await collectChunks(routed.chunks)).toMatchObject({ content: 'a:1 a:2' });
    expect(calls).toEqual(['a-model', 'a-model']);
  });

  test('direct surfaces the original error after the single retry', async () => {
    const { open, calls } = setup({ a: 'fail-unavailable' });
    const error = await open('a-model').catch(caught => caught);
    expect(error).toBeInstanceOf(ProviderError);
    expect(error.kind).toBe('unavailable');
    expect(calls).toEqual(['a-model', 'a-model']);
  });

  test('reports every failure when all auto routes fail', async () => {
    const { open } = setup({ a: 'fail-open', b: 'fail-first-chunk' });
    await expect(open('auto')).rejects.toThrow(/All routes failed for model auto: a-model: a limited; b-model: b reset/);
    await expect(open('auto')).rejects.toThrow('No available provider for model auto');
  });

  test('knows auto and registered models only', () => {
    const { router } = setup({ a: 'ok' });
    expect(router.knows('auto')).toBeTrue();
    expect(router.knows('a-anything')).toBeTrue();
    expect(router.knows('gpt-4')).toBeFalse();
    expect(router.knows('vision')).toBeFalse();
    expect(router.knows('agent')).toBeFalse();
  });
});

describe('parseAutoModels', () => {
  test('parses a comma list and falls back to defaults', () => {
    expect(parseAutoModels(' qwen3.8-max, glm-5.2-free ,')).toEqual(['qwen3.8-max', 'glm-5.2-free']);
    expect(parseAutoModels('')).toEqual([]);
    expect(parseAutoModels(undefined)).toEqual([]);
  });

  test('vision and agent route through their own chains', async () => {
    const { router, open, calls } = setup({ a: 'ok', b: 'ok', c: 'ok' });
    router.setChain('vision', ['c-model']);
    router.setChain('agent', ['b-model', 'a-model']);
    expect((await open('vision')).route.model).toBe('c-model');
    expect((await open('agent')).route.model).toBe('b-model');
    expect((await open('auto')).route.model).toBe('a-model');
    expect(calls).toEqual(['c-model', 'b-model', 'a-model']);
  });

  test('vision falls back to the text chains when no image model answers', async () => {
    const { router, open, calls } = setup({ a: 'ok', b: 'ok', c: 'fail-first-chunk' });
    router.setChain('vision', ['c-model']);
    router.setChain('agent', ['b-model']);
    expect((await open('vision')).route.model).toBe('b-model');
    expect(calls).toEqual(['c-model', 'b-model']);
    router.setChain('vision', []);
    expect((await open('vision')).route.model).toBe('b-model');
  });

  test('the vision chain alone never falls back to text models', async () => {
    const { router, calls } = setup({ a: 'ok', b: 'ok', c: 'fail-first-chunk' });
    router.setChain('vision', ['c-model']);
    router.setChain('agent', ['b-model']);
    const ownOnly = () => router.open('vision', route => ({ model: route.model, messages: [] }), undefined, undefined, true);
    await expect(ownOnly()).rejects.toThrow('c reset');
    expect(calls).toEqual(['c-model']);
    router.setChain('vision', []);
    await expect(ownOnly()).rejects.toThrow('No available provider for model vision');
    expect(calls).toEqual(['c-model']);
  });
});

describe('chainFor', () => {
  const ready = () => true;

  test('routes auto by what the request carries', () => {
    expect(chainFor('auto', { images: true, tools: true }, ready)).toBe('vision');
    expect(chainFor('auto', { images: false, tools: true }, ready)).toBe('agent');
    expect(chainFor('auto', { images: false, tools: false }, ready)).toBe('auto');
  });

  test('keeps explicit models and skips empty chains', () => {
    expect(chainFor('qwen-chat/qwen3.8-max', { images: true, tools: true }, ready)).toBe('qwen-chat/qwen3.8-max');
    expect(chainFor('vision', { images: true, tools: true }, ready)).toBe('vision');
    expect(chainFor('auto', { images: true, tools: true }, chain => chain !== 'vision')).toBe('agent');
    expect(chainFor('auto', { images: true, tools: false }, () => false)).toBe('auto');
  });
});

describe('preferredRoute', () => {
  const chain = ['qwen-chat', 'deepseek-default', 'glm-chat'];
  const roomy = (model: string) => model.startsWith('deepseek');

  test('keeps the pinned model for short prompts', () => {
    expect(preferredRoute(chain, 1_000, 240_000, roomy, 'qwen-chat')).toEqual({ model: 'qwen-chat' });
    expect(preferredRoute(chain, 1_000, 240_000, roomy)).toEqual({ model: undefined });
  });

  test('sends a long prompt to the first model that handles long prompts', () => {
    expect(preferredRoute(chain, 300_000, 240_000, roomy, 'qwen-chat')).toEqual({ model: 'deepseek-default', long: true });
    expect(preferredRoute(chain, 300_000, 240_000, roomy, 'deepseek-default')).toEqual({ model: 'deepseek-default' });
    expect(preferredRoute(chain, 300_000, 240_000, () => false, 'qwen-chat')).toEqual({ model: 'qwen-chat' });
    expect(preferredRoute(chain, 300_000, 0, roomy, 'qwen-chat')).toEqual({ model: 'qwen-chat' });
    expect(preferredRoute(chain, 300_000, 240_000, roomy, 'deepseek-reasoner')).toEqual({ model: 'deepseek-default', long: true });
  });
});
