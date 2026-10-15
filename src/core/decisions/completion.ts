import { createHash } from 'node:crypto';
import { ProviderError } from '../providers/errors.ts';
import type { ChatMessage, ProviderStream } from '../providers/provider.ts';

type OpenDecision = (model: string, messages: ChatMessage[], signal: AbortSignal, maxTokens: number) => Promise<ProviderStream>;
type Reply = { text: string; model: string };

export interface DecisionCompletionOptions {
  timeoutMs?: number;
  hedgeMs?: number;
  cacheMs?: number;
  reasoningTokens?: number;
}

export function decisionBudget(models: readonly string[], isReasoning: (model: string) => boolean): DecisionCompletionOptions {
  // A pure reasoning model counts thinking against max_tokens. An answer-only
  // budget can exhaust its allowance without producing a single JSON token.
  return models.length && models.every(isReasoning) ? { timeoutMs: 30_000, reasoningTokens: 1024 } : {};
}

export class DecisionCompletion {
  private readonly cache = new Map<string, { reply: Reply; until: number }>();
  private readonly pending = new Map<string, Promise<Reply>>();

  constructor(private readonly open: OpenDecision, private readonly options: DecisionCompletionOptions = {}) {}

  async complete<T>(models: string[], messages: ChatMessage[], read: (text: string) => T, budget: DecisionCompletionOptions = {}): Promise<{ answers: T; model: string }> {
    if (!models.length) throw new ProviderError('No API model is available for decisions', 'unavailable', 503);
    const key = createHash('sha256').update(JSON.stringify([models, messages, budget])).digest('hex');
    const cached = this.cache.get(key);
    if (cached && cached.until > Date.now()) return { answers: read(cached.reply.text), model: cached.reply.model };
    this.cache.delete(key);
    let work = this.pending.get(key);
    if (!work) {
      work = this.run(models, messages, read, budget).then(reply => {
        this.cache.set(key, { reply, until: Date.now() + (this.options.cacheMs ?? 30_000) });
        if (this.cache.size > 200) this.cache.delete(this.cache.keys().next().value!);
        return reply;
      }).finally(() => this.pending.delete(key));
      this.pending.set(key, work);
    }
    const reply = await work;
    return { answers: read(reply.text), model: reply.model };
  }

  private run<T>(models: string[], messages: ChatMessage[], read: (text: string) => T, budget: DecisionCompletionOptions): Promise<Reply> {
    const timeoutMs = budget.timeoutMs ?? this.options.timeoutMs ?? 8_000;
    const hedgeMs = this.options.hedgeMs ?? 750;
    // Budget grows with the requested answer shape, not the size of the history.
    const shape = String(messages.at(-1)?.content ?? '').split('Reply as JSON:').at(-1) ?? '';
    const maxTokens = Math.min(16_384, Math.max(256, Math.ceil(shape.length / 2) + 128) + (budget.reasoningTokens ?? this.options.reasoningTokens ?? 0));
    return new Promise((resolve, reject) => {
      const controllers: AbortController[] = [];
      const failures: string[] = [];
      let next = 0;
      let active = 0;
      let settled = false;
      let hedge: ReturnType<typeof setTimeout> | undefined;
      const finish = (reply?: Reply) => {
        if (settled) return;
        settled = true;
        clearTimeout(deadline);
        clearTimeout(hedge);
        for (const controller of controllers) controller.abort();
        if (reply) resolve(reply);
        else reject(new ProviderError(`No decision model answered: ${failures.join('; ')}`, 'unavailable', 503));
      };
      const deadline = setTimeout(() => {
        failures.push(`deadline exceeded (${timeoutMs} ms)`);
        finish();
      }, timeoutMs);
      const start = () => {
        if (settled || next >= models.length) return;
        const model = models[next++]!;
        const controller = new AbortController();
        controllers.push(controller);
        active++;
        clearTimeout(hedge);
        if (next < models.length) hedge = setTimeout(start, hedgeMs);
        void (async () => {
          const opened = await this.open(model, messages, controller.signal, maxTokens);
          let text = '';
          let startIndex = -1;
          let depth = 0;
          let quoted = false;
          let escaped = false;
          for await (const chunk of opened.chunks) {
            if (controller.signal.aborted) return;
            if (chunk.type !== 'content') continue;
            const offset = text.length;
            text += chunk.text;
            for (let index = offset; index < text.length; index++) {
              const char = text[index]!;
              if (startIndex < 0) {
                if (char !== '{') continue;
                startIndex = index;
              }
              if (quoted) {
                if (escaped) escaped = false;
                else if (char === '\\') escaped = true;
                else if (char === '"') quoted = false;
              } else if (char === '"') quoted = true;
              else if (char === '{') depth++;
              else if (char === '}' && --depth === 0) {
                const json = text.slice(startIndex, index + 1);
                read(json); // Only a valid, complete answer may win the race.
                finish({ text: json, model });
                return;
              }
            }
          }
          if (!settled) throw new Error('incomplete decision JSON');
        })().catch(error => {
          if (settled) return;
          failures.push(`${model}: ${(error instanceof Error ? error.message : String(error)).slice(0, 200)}`);
          active--;
          if (next < models.length) start();
          else if (!active) finish();
        });
      };
      start();
    });
  }
}
