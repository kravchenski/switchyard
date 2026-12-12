import { describe, expect, test } from 'bun:test';

import { ProviderError } from '../src/core/providers/errors.ts';
import type { ChatChunk, Provider } from '../src/core/providers/provider.ts';
import { ProviderRegistry } from '../src/core/providers/registry.ts';
import type { RoutingDecision } from '../src/core/router/decisions.ts';
import { rankModels } from '../src/core/models/stats.ts';
import { SmartRouter } from '../src/core/router/smart-router.ts';
import { collectChunks } from '../src/core/streaming/sse.ts';

type Plan = { firstChunkMs: number; fail?: boolean; extraTimeMs?: number };

function delayedProvider(id: string, plan: Plan, log: { calls: string[]; aborted: string[]; closed: string[] }): Provider {
  return {
    id,
    ownedBy: id,
    fallback: true,
    supports: model => model.startsWith(`${id}-`),
    listModels: async () => [`${id}-model`],
    capabilities: () => ({ nativeTools: false, reasoning: false, vision: false }),
    health: () => ({ available: true }),
    ...(plan.extraTimeMs ? { extraTimeMs: () => plan.extraTimeMs! } : {}),
    async stream(request, context) {
      log.calls.push(request.model);
      context?.signal?.addEventListener('abort', () => log.aborted.push(id));
      return {
        chunks: (async function* (): AsyncGenerator<ChatChunk> {
          try {
            await Bun.sleep(plan.firstChunkMs);
            if (plan.fail) throw new ProviderError(`${id} broke`, 'upstream', 502);
            yield { type: 'content', text: id };
          } finally {
            log.closed.push(id);
          }
        })(),
      };
    },
  };
}

function setup(plans: Record<string, Plan>, hedgeAfterMs?: number, firstChunkTimeoutMs = 5_000) {
  const log = { calls: [] as string[], aborted: [] as string[], closed: [] as string[] };
  const decisions: Array<Omit<RoutingDecision, 'id'>> = [];
  const registry = new ProviderRegistry();
  for (const [id, plan] of Object.entries(plans)) registry.register(delayedProvider(id, plan, log));
  const router = new SmartRouter(registry, Object.keys(plans).map(id => `${id}-model`), Date.now, {
    firstChunkTimeoutMs,
    ...(hedgeAfterMs === undefined ? {} : { hedgeAfterMs }),
    onDecision: decision => { decisions.push(decision); },
  });
  const open = async () => {
    const startedAt = performance.now();
    const routed = await router.open('auto', route => ({ model: route.model, messages: [] }));
    return { routed, elapsedMs: performance.now() - startedAt, content: (await collectChunks(routed.chunks)).content };
  };
  return { open, log, decisions, registry };
}

describe('hedged auto routing', () => {
  test('starts the next model when the first stays silent and keeps the faster answer', async () => {
    const { open, log, decisions } = setup({ slow: { firstChunkMs: 600 }, fast: { firstChunkMs: 10 } }, 40);
    const { routed, elapsedMs, content } = await open();
    expect(routed.route.model).toBe('fast-model');
    expect(content).toBe('fast');
    expect(elapsedMs).toBeLessThan(400);
    expect(log.aborted).toEqual(['slow']);
    expect(decisions.at(-1)!.attempts.map(attempt => [attempt.model, attempt.outcome])).toEqual([['fast-model', 'chosen'], ['slow-model', 'cancelled']]);
  });

  test('does not start a second model when the first answers in time', async () => {
    const { open, log } = setup({ quick: { firstChunkMs: 5 }, spare: { firstChunkMs: 5 } }, 200);
    const { routed } = await open();
    expect(routed.route.model).toBe('quick-model');
    expect(log.calls).toEqual(['quick-model']);
  });

  test('moves on at once when a model fails, without waiting for the hedge delay', async () => {
    const { open, log } = setup({ broken: { firstChunkMs: 5, fail: true }, good: { firstChunkMs: 5 } }, 1_000);
    const { routed, elapsedMs } = await open();
    expect(routed.route.model).toBe('good-model');
    expect(elapsedMs).toBeLessThan(500);
    expect(log.calls).toEqual(['broken-model', 'good-model']);
  });

  test('keeps at most two models in flight', async () => {
    const { open, log } = setup({ first: { firstChunkMs: 300 }, second: { firstChunkMs: 300 }, third: { firstChunkMs: 5 } }, 20);
    const { routed } = await open();
    expect(['first-model', 'second-model']).toContain(routed.route.model);
    expect(log.calls).toEqual(['first-model', 'second-model']);
  });

  test('waits for each model in turn when hedging is off', async () => {
    const { open, log } = setup({ slow: { firstChunkMs: 150 }, fast: { firstChunkMs: 5 } });
    const { routed } = await open();
    expect(routed.route.model).toBe('slow-model');
    expect(log.calls).toEqual(['slow-model']);
  });

  test('reports why each route failed when none answers', async () => {
    const { open, decisions } = setup({ one: { firstChunkMs: 5, fail: true }, two: { firstChunkMs: 5, fail: true } }, 1_000);
    await expect(open()).rejects.toThrow('All routes failed for model auto: one-model: one broke; two-model: two broke');
    const attempts = decisions.at(-1)!.attempts;
    expect(attempts.map(attempt => attempt.outcome)).toEqual(['failed', 'failed']);
    for (const attempt of attempts) expect(attempt.latencyMs!).toBeLessThan(1_000);
  });

  test('closes a cancelled route that answers after the winner', async () => {
    const { open, log, decisions } = setup({ late: { firstChunkMs: 120 }, early: { firstChunkMs: 5 } }, 20);
    await open();
    await Bun.sleep(250);
    expect(log.closed).toContain('late');
    const cancelled = decisions.at(-1)!.attempts.find(attempt => attempt.outcome === 'cancelled')!;
    expect(cancelled.latencyMs!).toBeGreaterThanOrEqual(0);
    expect(cancelled.latencyMs!).toBeLessThan(1_000);
  });

  test('records the winner and cools down a route that failed', async () => {
    const { open, registry, decisions } = setup({ broken: { firstChunkMs: 5, fail: true }, good: { firstChunkMs: 5 } }, 1_000);
    await open();
    expect(registry.stats.get('good-model')).toMatchObject({ successes: 1, lastOutcome: 'success' });
    await open();
    expect(decisions.at(-1)!.skipped.map(skip => skip.model)).toEqual(['broken-model']);
  });

  test('gives up on a route that stays silent past its first-chunk timeout plus its extra time', async () => {
    const silent = setup({ a: { firstChunkMs: 400 }, b: { firstChunkMs: 400 } }, 20, 100);
    const startedAt = performance.now();
    await expect(silent.open()).rejects.toThrow('no response within 100 ms');
    expect(performance.now() - startedAt).toBeLessThan(350);
    const patient = setup({ slow: { firstChunkMs: 200, extraTimeMs: 300 }, other: { firstChunkMs: 5, fail: true } }, 20, 100);
    expect((await patient.open()).content).toBe('slow');
  });

  test('pushes a model that used to be fast behind the winner once it stays silent', async () => {
    const { open, registry } = setup({ slow: { firstChunkMs: 300 }, fast: { firstChunkMs: 5 } }, 40);
    registry.stats.recordSuccess('slow-model', 10);
    registry.stats.recordSuccess('fast-model', 30);
    await open();
    expect(registry.stats.get('slow-model')).toMatchObject({ successes: 1, failures: 0 });
    expect(registry.stats.get('slow-model')!.latencyMs!).toBeGreaterThanOrEqual(40);
    expect(rankModels(['slow-model', 'fast-model'], registry.stats)).toEqual(['fast-model', 'slow-model']);
  });
});
