import { ProviderError, type ProviderErrorKind } from '../providers/errors.ts';
import type { ChatChunk, ChatMessage, ChatRequest, Provider, ProviderStream } from '../providers/provider.ts';
import type { ProviderRegistry } from '../providers/registry.ts';
import { primeChunks } from '../streaming/sse.ts';
import type { RouteAttempt, RoutingDecision, SkippedRoute } from './decisions.ts';

export const AUTO_MODEL = 'auto';
export const VISION_MODEL = 'vision';
export const AGENT_MODEL = 'agent';
const VIRTUAL_MODELS = [AUTO_MODEL, VISION_MODEL, AGENT_MODEL] as const;
export type VirtualModel = typeof VIRTUAL_MODELS[number];

export function isVirtualModel(model: string): model is VirtualModel {
  return (VIRTUAL_MODELS as readonly string[]).includes(model);
}

export function chainFor(model: string, request: { images: boolean; tools: boolean }, ready: (chain: VirtualModel) => boolean) {
  if (model !== AUTO_MODEL) return model;
  if (request.images && ready(VISION_MODEL)) return VISION_MODEL;
  if (request.tools && ready(AGENT_MODEL)) return AGENT_MODEL;
  return AUTO_MODEL;
}

const PROVIDER_COOLDOWN_MS = 30_000;
const NOT_MODEL_FAULTS: ProviderErrorKind[] = ['rate_limit', 'quota_exhausted', 'auth', 'unavailable', 'invalid_request'];
const MODEL_TIMEOUT_COOLDOWN_MS = 10 * 60_000;
const WEB_TIMEOUT_COOLDOWN_MS = 2 * 60_000;
const MAX_ROUTES_IN_FLIGHT = 2;
const MAX_RECOVERIES = 3;
const CONTINUE_PROMPT = 'Your previous reply was cut off. Continue exactly where it stopped, without repeating anything you already wrote.';

export interface SmartRouterOptions {
  firstChunkTimeoutMs?: number;
  webFirstChunkTimeoutMs?: number;
  hedgeAfterMs?: number;
  autoEnabled?: (providerId: string) => boolean;
  prepareAuto?: () => void;
  onDecision?: (decision: Omit<RoutingDecision, 'id'>) => number | void;
}

export interface Route {
  provider: Provider;
  model: string;
}

export interface RoutedStream extends ProviderStream {
  route: Route;
  decisionId?: number;
}

export function decisionIdOf(error: unknown) {
  return error && typeof error === 'object' && 'decisionId' in error && typeof error.decisionId === 'number' ? error.decisionId : undefined;
}

class FirstChunkTimeout extends Error {}
class EmptyReply extends Error {}
class StalledReply extends Error {}

type Primed = { stream: ProviderStream; chunks: Awaited<ReturnType<typeof primeChunks>>; latencyMs: number; controller: AbortController };
type Opened = Omit<Primed, 'latencyMs'> & { route: Route };
type Settled = { ok: true; value: Primed } | { ok: false; error: unknown };

interface Launch {
  route: Route;
  controller: AbortController;
  startedAt: number;
  settled: Promise<Settled>;
}

function hedgeTimer(ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const fired = new Promise<'hedge'>(resolve => { timer = setTimeout(() => resolve('hedge'), ms); });
  return { fired, clear: () => clearTimeout(timer) };
}

function withTimeout<T>(work: Promise<T>, ms: number | undefined, onTimeout: () => void) {
  if (!ms) return work;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      onTimeout();
      reject(new FirstChunkTimeout(`no response within ${ms} ms`));
    }, ms);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

export class SmartRouter {
  private readonly cooldownUntil = new Map<string, number>();
  private readonly modelCooldownUntil = new Map<string, { until: number; reason: string }>();
  private readonly chains = new Map<VirtualModel, string[]>();

  constructor(
    private readonly registry: ProviderRegistry,
    autoModels: string[] = [],
    private readonly now: () => number = Date.now,
    private readonly options: SmartRouterOptions = {},
  ) {
    this.chains.set(AUTO_MODEL, [...autoModels]);
  }

  setAutoModels(models: string[]) {
    if (models.length) this.chains.set(AUTO_MODEL, [...models]);
  }

  setChain(model: VirtualModel, models: string[]) {
    if (model === AUTO_MODEL) this.setAutoModels(models);
    else this.chains.set(model, [...models]);
  }

  autoChain(model: VirtualModel = AUTO_MODEL): readonly string[] {
    return this.chains.get(model) ?? [];
  }

  private visionWithFallback() {
    const vision = this.autoChain(VISION_MODEL);
    const text = [...this.autoChain(AGENT_MODEL), ...this.autoChain(AUTO_MODEL)];
    return [...new Set([...vision, ...text])];
  }

  knows(model: string) {
    return model === AUTO_MODEL || Boolean(this.registry.resolve(model));
  }

  routes(model: string, preferredModel?: string, skipped: SkippedRoute[] = [], ownChainOnly = false, tried: ReadonlySet<string> = new Set()): Route[] {
    if (!isVirtualModel(model)) {
      const provider = this.registry.resolve(model);
      return provider ? [{ provider, model }] : [];
    }
    this.options.prepareAuto?.();
    const now = this.now();
    const chain = (model === VISION_MODEL && !ownChainOnly ? this.visionWithFallback() : this.autoChain(model)).filter(candidate => !tried.has(candidate));
    const candidates = preferredModel && chain.includes(preferredModel)
      ? [preferredModel, ...chain.filter(candidate => candidate !== preferredModel)]
      : chain;
    const skip = (candidate: string, reason: string) => {
      skipped.push({ model: candidate, reason });
      return [];
    };
    return candidates.flatMap(candidate => {
      const provider = this.registry.resolve(candidate);
      if (!provider) return skip(candidate, 'no provider serves this model');
      const health = provider.health();
      if (!health.available) return skip(candidate, `${provider.id} unavailable${health.reason ? `: ${health.reason}` : ''}`);
      if (this.options.autoEnabled && !this.options.autoEnabled(provider.id)) return skip(candidate, `${provider.id} is off in auto`);
      if (!this.registry.availability.isAvailable(candidate)) return skip(candidate, 'model is not available for this key');
      if ((this.cooldownUntil.get(provider.id) ?? 0) > now) return skip(candidate, `${provider.id} cooling down after an error`);
      const modelCooldown = this.modelCooldownUntil.get(candidate);
      if (modelCooldown && modelCooldown.until > now) return skip(candidate, `model cooling down after ${modelCooldown.reason}`);
      return [{ provider, model: candidate }];
    });
  }

  private async attempt(route: Route, build: (route: Route) => ChatRequest, controller: AbortController, timeoutMs: number | undefined) {
    const startedAt = this.now();
    const pending = (async () => {
      const stream = await route.provider.stream(build(route), { signal: controller.signal });
      return { stream, chunks: await primeChunks(stream.chunks) };
    })();
    const result = await withTimeout(pending, timeoutMs, () => {
      controller.abort();
      pending.then(late => late.chunks.return(undefined), () => undefined);
    });
    return { ...result, latencyMs: this.now() - startedAt, controller };
  }

  private succeeded(route: Route, latencyMs: number) {
    this.cooldownUntil.delete(route.provider.id);
    this.registry.stats.recordSuccess(route.model, latencyMs);
  }

  private recordFailure(route: Route, error: unknown, coolDown: boolean) {
    const modelMissing = error instanceof ProviderError && error.kind === 'model_unavailable';
    if (!(error instanceof ProviderError && NOT_MODEL_FAULTS.includes(error.kind))) this.registry.stats.recordFailure(route.model);
    if (modelMissing) this.registry.availability.markUnavailable(route.model, error.message);
    if (!coolDown) return;
    if (error instanceof FirstChunkTimeout) this.modelCooldownUntil.set(route.model, { until: this.now() + (route.provider.fallback ? MODEL_TIMEOUT_COOLDOWN_MS : WEB_TIMEOUT_COOLDOWN_MS), reason: 'a timeout' });
    else if (error instanceof EmptyReply || error instanceof StalledReply) this.modelCooldownUntil.set(route.model, { until: this.now() + (route.provider.fallback ? MODEL_TIMEOUT_COOLDOWN_MS : WEB_TIMEOUT_COOLDOWN_MS), reason: error instanceof EmptyReply ? 'an empty reply' : 'a stalled reply' });
    else if (route.provider.fallback && error instanceof ProviderError && error.kind === 'upstream' && (error.status ?? 0) >= 500) this.modelCooldownUntil.set(route.model, { until: this.now() + PROVIDER_COOLDOWN_MS, reason: `an error (HTTP ${error.status})` });
    else if (!modelMissing) this.cooldownUntil.set(route.provider.id, this.now() + PROVIDER_COOLDOWN_MS);
  }

  private decide(model: string, mode: RoutingDecision['mode'], preferredModel: string | undefined, skipped: SkippedRoute[], attempts: RouteAttempt[], chosen?: Route, error?: unknown, details?: Record<string, unknown>) {
    return this.options.onDecision?.({
      ...(details ? { details } : {}),
      at: this.now(),
      requestedModel: model,
      mode,
      ...(preferredModel ? { preferredModel } : {}),
      skipped,
      attempts,
      ...(chosen ? { chosen: { model: chosen.model, provider: chosen.provider.id } } : {}),
      ...(error ? { error: errorText(error) } : {}),
    });
  }

  async open(model: string, build: (route: Route) => ChatRequest, preferredModel?: string, details?: Record<string, unknown>, ownChainOnly = false): Promise<RoutedStream> {
    const opened = await this.openRoute(model, build, preferredModel, details, ownChainOnly, new Set());
    if (!isVirtualModel(model)) return opened;
    return { ...opened, chunks: this.recovering(opened, model, build, details, ownChainOnly) };
  }

  private async *recovering(first: RoutedStream & Opened, model: string, build: (route: Route) => ChatRequest, details: Record<string, unknown> | undefined, ownChainOnly: boolean): AsyncGenerator<ChatChunk> {
    const tried = new Set<string>();
    let current: Opened = first;
    let written = '';
    let answered = false;
    for (let recovery = 1; ; recovery++) {
      let toolCalled = false;
      let failure: unknown;
      try {
        for await (const chunk of this.watched(current)) {
          if (chunk.type === 'tool_call') toolCalled = answered = true;
          if (chunk.type === 'content') {
            written += chunk.text;
            answered ||= chunk.text.trim().length > 0;
          }
          yield chunk;
        }
        if (answered) return;
        failure = new EmptyReply(`${current.route.model} returned an empty reply`);
      } catch (error) {
        if (toolCalled) throw error;
        failure = error;
      }
      this.recordFailure(current.route, failure, true);
      tried.add(current.route.model);
      if (recovery > MAX_RECOVERIES) throw failure;
      const resume: ChatMessage[] = written ? [{ role: 'assistant', content: written }, { role: 'user', content: CONTINUE_PROMPT }] : [];
      const resumed = (route: Route) => {
        const request = build(route);
        return resume.length ? { ...request, messages: [...request.messages, ...resume] } : request;
      };
      current = await this.openRoute(model, resumed, undefined, { ...details, recovery: { attempt: recovery, after: errorText(failure), resumedChars: written.length } }, ownChainOnly, tried)
        .catch(() => { throw failure; });
    }
  }

  private async *watched(opened: Opened): AsyncGenerator<ChatChunk> {
    const stallMs = this.firstChunkTimeout(opened.route);
    const iterator = opened.chunks;
    try {
      while (true) {
        const next = await withTimeout(iterator.next(), stallMs, () => opened.controller.abort())
          .catch(error => { throw error instanceof FirstChunkTimeout ? new StalledReply(`${opened.route.model} stopped answering for ${stallMs} ms`) : error; });
        if (next.done) return;
        yield next.value;
      }
    } finally {
      void iterator.return(undefined).catch(() => undefined);
    }
  }

  private async openRoute(model: string, build: (route: Route) => ChatRequest, preferredModel: string | undefined, details: Record<string, unknown> | undefined, ownChainOnly: boolean, tried: ReadonlySet<string>): Promise<RoutedStream & Opened> {
    const skipped: SkippedRoute[] = [];
    let routes = this.routes(model, preferredModel, skipped, ownChainOnly, tried);
    const virtual = isVirtualModel(model);
    const mode: RoutingDecision['mode'] = virtual ? 'fallback' : 'direct';
    if (!routes.length) {
      const error = new ProviderError(`No available provider for model ${model}`, 'unavailable');
      throw withDecision(error, this.decide(model, mode, preferredModel, skipped, [], undefined, error, details));
    }
    const failures: string[] = [];
    const attempts: RouteAttempt[] = [];
    const finish = (route: Route, result: Omit<Opened, 'route'>): RoutedStream & Opened => {
      const decisionId = this.decide(model, mode, preferredModel, skipped, attempts, route, undefined, details);
      return { ...result.stream, stream: result.stream, chunks: result.chunks, controller: result.controller, route, ...(typeof decisionId === 'number' ? { decisionId } : {}) };
    };
    const fail = (error: unknown): never => {
      throw withDecision(error, this.decide(model, mode, preferredModel, skipped, attempts, undefined, error, details));
    };
    if (routes.length === 1) {
      const won = await this.sequential(routes, build, attempts, failures, true).catch(error => fail(error));
      return finish(won!.route, won!);
    }
    const pinned = virtual && preferredModel && routes[0]?.model === preferredModel ? routes[0] : undefined;
    if (pinned) {
      const won = await this.sequential([pinned], build, attempts, failures, false);
      if (won) return finish(won.route, won);
      routes = routes.slice(1);
    }
    const won = this.options.hedgeAfterMs
      ? await this.hedged(routes, build, attempts, failures, this.options.hedgeAfterMs)
      : await this.sequential(routes, build, attempts, failures, false);
    if (won) return finish(won.route, won);
    return fail(new ProviderError(`All routes failed for model ${model}: ${failures.join('; ')}`, 'unavailable'));
  }

  private firstChunkTimeout(route: Route) {
    return route.provider.fallback ? this.options.firstChunkTimeoutMs : this.options.webFirstChunkTimeoutMs ?? this.options.firstChunkTimeoutMs;
  }

  private launch(route: Route, build: (route: Route) => ChatRequest): Launch {
    const controller = new AbortController();
    const startedAt = this.now();
    const settled = (async (): Promise<Settled> => {
      try {
        const request = build(route);
        const timeout = this.firstChunkTimeout(route);
        return { ok: true, value: await this.attempt(route, () => request, controller, timeout && timeout + (route.provider.extraTimeMs?.(request) ?? 0)) };
      } catch (error) {
        return { ok: false, error };
      }
    })();
    return { route, controller, startedAt, settled };
  }

  private cancel(launch: Launch, attempts: RouteAttempt[]) {
    const latencyMs = this.now() - launch.startedAt;
    launch.controller.abort();
    launch.settled.then(late => { if (late.ok) void late.value.chunks.return(undefined); });
    this.registry.stats.recordAtLeast(launch.route.model, latencyMs);
    attempts.push({ model: launch.route.model, provider: launch.route.provider.id, outcome: 'cancelled', latencyMs });
  }

  private async hedged(routes: Route[], build: (route: Route) => ChatRequest, attempts: RouteAttempt[], failures: string[], hedgeAfterMs: number) {
    const waiting = [...routes];
    const running: Launch[] = [];
    const startNext = () => {
      const route = waiting.shift();
      if (route) running.push(this.launch(route, build));
    };
    startNext();
    while (running.length) {
      const timer = waiting.length && running.length < MAX_ROUTES_IN_FLIGHT ? hedgeTimer(hedgeAfterMs) : undefined;
      const next = await Promise.race([
        ...running.map(launch => launch.settled.then(settled => ({ launch, settled }))),
        ...(timer ? [timer.fired] : []),
      ]);
      timer?.clear();
      if (next === 'hedge') {
        startNext();
        continue;
      }
      const { launch, settled } = next;
      running.splice(running.indexOf(launch), 1);
      if (settled.ok) {
        this.succeeded(launch.route, settled.value.latencyMs);
        attempts.push({ model: launch.route.model, provider: launch.route.provider.id, outcome: 'chosen', latencyMs: settled.value.latencyMs });
        for (const other of running) this.cancel(other, attempts);
        return { ...settled.value, route: launch.route };
      }
      attempts.push(failedAttempt(launch.route, settled.error, this.now() - launch.startedAt));
      this.recordFailure(launch.route, settled.error, true);
      failures.push(`${launch.route.model}: ${errorText(settled.error)}`);
      startNext();
    }
    return undefined;
  }

  private async sequential(routes: Route[], build: (route: Route) => ChatRequest, attempts: RouteAttempt[], failures: string[], only: boolean) {
    for (const route of routes) {
      // A direct (single-route) open gets one extra chance: browser chats
      // often fail transiently on a cold start (page not hydrated yet, model
      // list still loading) and a fresh attempt re-opens the page warm.
      const tries = only ? 2 : 1;
      for (let tryIndex = 1; ; tryIndex++) {
        const startedAt = this.now();
        try {
          const request = build(route);
          const timeout = only ? undefined : this.firstChunkTimeout(route);
          const primed = await this.attempt(route, () => request, new AbortController(), timeout && timeout + (route.provider.extraTimeMs?.(request) ?? 0));
          this.succeeded(route, primed.latencyMs);
          attempts.push({ model: route.model, provider: route.provider.id, outcome: 'chosen', latencyMs: primed.latencyMs });
          return { ...primed, route };
        } catch (error) {
          attempts.push(failedAttempt(route, error, this.now() - startedAt));
          if (tryIndex < tries && error instanceof ProviderError && error.kind === 'unavailable') continue;
          this.recordFailure(route, error, !only);
          if (only) throw error;
          failures.push(`${route.model}: ${errorText(error)}`);
          break;
        }
      }
    }
    return undefined;
  }
}

function withDecision(error: unknown, decisionId: number | void) {
  if (typeof decisionId === 'number' && error && typeof error === 'object') Object.assign(error, { decisionId });
  return error;
}

function errorText(error: unknown) {
  return (error instanceof Error ? error.message : String(error)).slice(0, 300);
}

function failedAttempt(route: Route, error: unknown, latencyMs: number): RouteAttempt {
  return { model: route.model, provider: route.provider.id, outcome: error instanceof FirstChunkTimeout ? 'timeout' : 'failed', latencyMs, error: errorText(error) };
}

export function preferredRoute(chain: readonly string[], promptChars: number, limit: number, handlesLongPrompts: (model: string) => boolean, pinned?: string) {
  if (!limit || promptChars <= limit) return { model: pinned };
  if (pinned && chain.includes(pinned) && handlesLongPrompts(pinned)) return { model: pinned };
  const long = chain.find(handlesLongPrompts);
  return long ? { model: long, long: true } : { model: pinned };
}

export function parseAutoModels(value: string | undefined) {
  const models = (value ?? '').split(',').map(model => model.trim()).filter(Boolean);
  return models;
}
