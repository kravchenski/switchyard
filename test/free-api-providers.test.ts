import { describe, expect, test } from 'bun:test';

import { runAccountsCommand, type AccountsCliDeps } from '../src/cli/accounts.ts';
import { buildOverview } from '../src/cli/overview.ts';
import type { Credential } from '../src/core/accounts/credential-store.ts';
import { collectChunks } from '../src/core/streaming/sse.ts';
import { accountEndpoint, API_KEY_PROVIDERS, apiKeyProvider, createApiProvider, defaultAuto, FREE_API_PROVIDERS, verifyProviderKey } from '../src/providers/catalog.ts';

function upstream(ids: string[]) {
  const calls: Array<{ url: string; body?: any; auth?: string }> = [];
  const fetchFn = (async (url: string, init: RequestInit = {}) => {
    calls.push({ url, body: init.body ? JSON.parse(String(init.body)) : undefined, auth: (init.headers as Record<string, string>)?.Authorization });
    if (url.endsWith('/models')) return Response.json({ data: ids.map(id => ({ id })) });
    return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: 'pong' } }] })}\n\ndata: [DONE]\n\n`);
  }) as unknown as typeof fetch;
  return { fetchFn, calls };
}

const definition = (id: string) => apiKeyProvider(id)!;

describe('free API providers', () => {
  test('lists OpenRouter free models under the provider namespace and sends the plain id upstream', async () => {
    const { fetchFn, calls } = upstream(['qwen/qwen3.8-27b:free', 'openai/gpt-5', 'meta/llama-guard:free', 'nvidia/nemotron-3.5-lightning:free']);
    const provider = createApiProvider(definition('openrouter'), { env: { OPENROUTER_API_KEY: 'or-key' }, fetch: fetchFn });
    expect(await provider.listModels()).toEqual(['openrouter/qwen/qwen3.8-27b:free', 'openrouter/nvidia/nemotron-3.5-lightning:free']);
    expect(provider.supports('openrouter/qwen/qwen3.8-27b:free')).toBeTrue();
    expect(provider.supports('qwen/qwen3.8-27b:free')).toBeFalse();
    const stream = await provider.stream({ model: 'openrouter/qwen/qwen3.8-27b:free', messages: [] });
    expect((await collectChunks(stream.chunks)).content).toBe('pong');
    expect(calls.at(-1)).toMatchObject({ url: 'https://openrouter.ai/api/v1/chat/completions', body: { model: 'qwen/qwen3.8-27b:free' }, auth: 'Bearer or-key' });
  });

  test('normalizes Gemini ids and drops non-chat models', async () => {
    const { fetchFn, calls } = upstream(['models/gemini-2.5-flash', 'models/text-embedding-004', 'models/imagen-4', 'models/gemma-3-27b-it']);
    const gemini = createApiProvider(definition('gemini'), { env: { GEMINI_API_KEY: 'g' }, fetch: fetchFn });
    expect(await gemini.listModels()).toEqual(['gemini/gemini-2.5-flash', 'gemini/gemma-3-27b-it']);
    await gemini.stream({ model: 'gemini/gemini-2.5-flash', messages: [] });
    expect(calls.at(-1)?.body.model).toBe('gemini-2.5-flash');
  });

  test('drops speech, guard and embedding models from other providers', async () => {
    const { fetchFn } = upstream(['llama-3.3-70b-versatile', 'whisper-large-v3', 'meta-llama/llama-guard-4-12b', 'playai-tts']);
    const groq = createApiProvider(definition('groq'), { env: { GROQ_API_KEY: 'k' }, fetch: fetchFn });
    expect(await groq.listModels()).toEqual(['groq/llama-3.3-70b-versatile']);
  });

  test('is unavailable without a key and uses a saved key from the registry', async () => {
    const { fetchFn, calls } = upstream(['llama3.3-70b']);
    const cerebras = createApiProvider(definition('cerebras'), { env: {}, fetch: fetchFn });
    expect(cerebras.health()).toEqual({ available: false, reason: 'CEREBRAS_API_KEY is not set; or run: bun run account add cerebras --api-key' });
    expect(await cerebras.listModels()).toEqual([]);
    const saved = createApiProvider(definition('cerebras'), { env: {}, fetch: fetchFn }, { list: () => [{ method: 'api-key', token: 'saved' }] });
    expect(saved.health()).toEqual({ available: true });
    await saved.stream({ model: 'cerebras/llama3.3-70b', messages: [] });
    expect(calls.at(-1)?.auth).toBe('Bearer saved');
  });

  test('checks a key against the provider model list', async () => {
    const { fetchFn, calls } = upstream(['a', 'b']);
    expect(await verifyProviderKey(definition('mistral'), 'k', fetchFn)).toBe(2);
    expect(calls[0]?.url).toBe('https://api.mistral.ai/v1/models');
    const denied = (async () => new Response('nope', { status: 401 })) as unknown as typeof fetch;
    await expect(verifyProviderKey(definition('sambanova'), 'k', denied)).rejects.toThrow('SambaNova key check failed: 401');
  });

  test('every provider has a unique id, an env variable and a key page', () => {
    const ids = API_KEY_PROVIDERS.map(provider => provider.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(['nvidia', 'openrouter', 'groq', 'gemini', 'cerebras', 'mistral', 'sambanova', 'github-models', 'huggingface', 'bigmodel', 'cohere', 'aion', 'ovhcloud', 'llm7', 'zai', 'ollama-cloud', 'opencode-zen', 'kilo', 'cloudflare', 'tokenharbor', 'aihubmix', 'ashna', 'nararouter', 'xkiro']);
    for (const provider of FREE_API_PROVIDERS) {
      expect(provider.apiKeyEnv).toMatch(/^[A-Z0-9_]+_API_KEY$/);
      expect(provider.keyUrl).toStartWith('https://');
      expect(provider.namespace).toBeTrue();
    }
  });
});

describe('API key providers in the overview and CLI', () => {
  test('shows one row per API key provider with its key page', () => {
    const rows = buildOverview({
      env: { GROQ_API_KEY: 'x' },
      credentials: () => [{ id: 'openrouter-1', provider: 'openrouter', email: 'main', password: '', method: 'api-key', token: 't' } satisfies Credential],
      deepseekAccounts: () => [],
      accountStates: () => [],
      signIn: () => undefined,
      webSites: [],
      apiKeyProviders: API_KEY_PROVIDERS,
    });
    const byId = Object.fromEntries(rows.map(row => [row.id, row]));
    expect(byId.openrouter).toMatchObject({ state: 'connected', detail: 'API key (saved)', url: 'https://openrouter.ai/keys' });
    expect(byId.groq).toMatchObject({ state: 'connected', detail: 'API key (environment)' });
    expect(byId.gemini).toMatchObject({ state: 'not-connected', fix: 'bun run account add gemini --api-key' });
  });

  test('accepts API keys for the new providers', async () => {
    const saved: Array<{ provider: string; label: string }> = [];
    const lines: string[] = [];
    const deps: AccountsCliDeps = {
      store: {
        list: () => [],
        addApiKey: input => {
          saved.push({ provider: input.provider, label: input.label });
          return { id: `${input.provider}-1`, provider: input.provider, email: input.label, password: '', method: 'api-key', token: input.apiKey };
        },
        remove: () => false,
      },
      askHidden: async () => 'key',
      log: line => lines.push(line),
      verifyApiKey: async () => 17,
    };
    expect(await runAccountsCommand(['add', 'openrouter', '--api-key'], deps)).toBe(0);
    expect(saved).toEqual([{ provider: 'openrouter', label: 'default' }]);
    expect(lines[0]).toBe('Key works: 17 models available');
    await expect(runAccountsCommand(['add', 'unknown-ai', '--api-key'], deps)).rejects.toThrow('Unknown provider: unknown-ai');
  });
});

describe('saved key cache', () => {
  test('forgetting saved keys makes providers read a newly saved key at once', async () => {
    const { forgetSavedKeys } = await import('../src/providers/catalog.ts');
    let saved: Array<{ method: 'api-key'; token: string }> = [];
    const groq = createApiProvider(definition('groq'), { env: {} }, { list: () => saved });
    expect(groq.health().available).toBeFalse();
    saved = [{ method: 'api-key', token: 'new-key' }];
    expect(groq.health().available).toBeFalse();
    forgetSavedKeys();
    expect(groq.health().available).toBeTrue();
  });
});

describe('more free providers', () => {
  test('OVHcloud works without a key and sends no Authorization header', async () => {
    const calls: Array<{ url: string; auth?: string }> = [];
    const fetchFn = (async (url: string, init: RequestInit = {}) => {
      calls.push({ url, auth: (init.headers as Record<string, string>)?.Authorization });
      if (url.endsWith('/models')) return Response.json({ data: [{ id: 'Mistral-Nemo-Instruct-2407' }, { id: 'Qwen3Guard-Gen-0.6B' }, { id: 'bge-m3' }, { id: 'stable-diffusion-xl-base-v10' }] });
      return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: 'Pong' } }] })}\n\ndata: [DONE]\n\n`);
    }) as unknown as typeof fetch;
    const provider = createApiProvider(definition('ovhcloud'), { env: {}, fetch: fetchFn });
    expect(provider.health().available).toBeTrue();
    expect(await provider.listModels()).toEqual(['ovhcloud/Mistral-Nemo-Instruct-2407']);
    const { chunks } = await provider.stream({ model: 'ovhcloud/Mistral-Nemo-Instruct-2407', messages: [{ role: 'user', content: 'hi' }] });
    expect((await collectChunks(chunks)).content).toBe('Pong');
    expect(calls.every(call => call.auth === undefined)).toBeTrue();
  });

  test('GitHub Models reads its catalog URL, sends GitHub headers and needs a token', async () => {
    const calls: Array<{ url: string; headers: Record<string, string> }> = [];
    const fetchFn = (async (url: string, init: RequestInit = {}) => {
      calls.push({ url, headers: init.headers as Record<string, string> });
      return Response.json([{ id: 'openai/gpt-4.1' }, { id: 'openai/text-embedding-3-large' }]);
    }) as unknown as typeof fetch;
    expect(createApiProvider(definition('github-models'), { env: {} }).health().available).toBeFalse();
    const provider = createApiProvider(definition('github-models'), { env: { GITHUB_MODELS_API_KEY: 'ghp' }, fetch: fetchFn });
    expect(await provider.listModels()).toEqual(['github-models/openai/gpt-4.1']);
    expect(calls[0]!.url).toBe('https://models.github.ai/catalog/models');
    expect(calls[0]!.headers).toMatchObject({ Accept: 'application/vnd.github+json', Authorization: 'Bearer ghp' });
    expect(await verifyProviderKey(definition('github-models'), 'ghp', fetchFn)).toBe(2);
  });

  test('BigModel keeps only its free flash models', async () => {
    const { fetchFn } = upstream(['glm-4-flash-250414', 'glm-4.6', 'glm-4.5-flash', 'GLM-4.7-Flash', 'glm-5.3-flash', 'glm-5.3-flashx', 'embedding-3']);
    const provider = createApiProvider(definition('bigmodel'), { env: { BIGMODEL_API_KEY: 'k' }, fetch: fetchFn });
    expect(await provider.listModels()).toEqual(['bigmodel/glm-4-flash-250414', 'bigmodel/glm-4.5-flash', 'bigmodel/GLM-4.7-Flash']);
  });

  test('shows a provider with an optional key as connected in the overview', () => {
    const rows = buildOverview({ env: {}, credentials: () => [], deepseekAccounts: () => [], accountStates: () => [], signIn: () => undefined, webSites: [], apiKeyProviders: API_KEY_PROVIDERS });
    expect(rows.find(row => row.id === 'ovhcloud')).toMatchObject({ state: 'connected', detail: 'No key: anonymous limits; add a key for more' });
    expect(rows.find(row => row.id === 'cohere')).toMatchObject({ state: 'not-connected' });
  });

  test('Kilo Gateway lists only free models and works without a key', async () => {
    const { fetchFn, calls } = upstream(['kilo-auto/free', 'kilo-auto/frontier', 'qwen/qwen3.8-27b:free', 'anthropic/claude-opus-5', 'nvidia/nemotron-3.5-content-safety:free']);
    const provider = createApiProvider(definition('kilo'), { env: {}, fetch: fetchFn });
    expect(provider.health().available).toBeTrue();
    expect(await provider.listModels()).toEqual(['kilo/kilo-auto/free', 'kilo/qwen/qwen3.8-27b:free']);
    await collectChunks((await provider.stream({ model: 'kilo/kilo-auto/free', messages: [{ role: 'user', content: 'hi' }] })).chunks);
    expect(calls.at(-1)).toMatchObject({ url: 'https://api.kilo.ai/api/gateway/chat/completions', auth: undefined, body: { model: 'kilo-auto/free' } });
  });

  test('OpenCode Zen and Z.AI keep only their free models', async () => {
    const zen = createApiProvider(definition('opencode-zen'), { env: { OPENCODE_ZEN_API_KEY: 'k' }, fetch: upstream(['deepseek-v4-flash-free', 'claude-opus-5', 'big-pickle']).fetchFn });
    expect(await zen.listModels()).toEqual(['opencode-zen/deepseek-v4-flash-free']);
    const zai = createApiProvider(definition('zai'), { env: { ZAI_API_KEY: 'k' }, fetch: upstream(['glm-4.7-flash', 'glm-5.3', 'glm-5.3-flash', 'glm-5.3-flashx', 'glm-4.6v-flash']).fetchFn });
    expect(await zai.listModels()).toEqual(['zai/glm-4.7-flash', 'zai/glm-4.6v-flash']);
  });

  test('Cloudflare puts the Account ID from the saved key or the environment into the URL', async () => {
    const calls: Array<{ url: string; auth?: string }> = [];
    const fetchFn = (async (url: string, init: RequestInit = {}) => {
      calls.push({ url, auth: (init.headers as Record<string, string>)?.Authorization });
      if (url.includes('/models/search')) return Response.json({ success: true, result: [{ name: '@cf/meta/llama-3.3-70b-instruct-fp8-fast' }] });
      return new Response(`data: ${JSON.stringify({ choices: [{ delta: { content: 'pong' } }] })}\n\ndata: [DONE]\n\n`);
    }) as unknown as typeof fetch;
    const cloudflare = definition('cloudflare');
    const saved = createApiProvider(cloudflare, { env: { CLOUDFLARE_API_KEY: 'acc123:token' }, fetch: fetchFn });
    expect(await saved.listModels()).toContain('cloudflare/@cf/meta/llama-3.3-70b-instruct-fp8-fast');
    expect(await saved.listModels()).toContain('cloudflare/@cf/qwen/qwen3-30b-a3b-fp8');
    expect(await saved.listModels()).not.toContain('cloudflare/@cf/moonshotai/kimi-k2.6');
    expect(await saved.listModels()).not.toContain('cloudflare/@cf/qwen/qwq-32b');
    await collectChunks((await saved.stream({ model: 'cloudflare/@cf/zai-org/glm-4.7-flash', messages: [{ role: 'user', content: 'hi' }] })).chunks);
    expect(calls.at(-1)).toEqual({ url: 'https://api.cloudflare.com/client/v4/accounts/acc123/ai/v1/chat/completions', auth: 'Bearer token' });
    const fromEnv = createApiProvider(cloudflare, { env: { CLOUDFLARE_API_KEY: 'token2', CLOUDFLARE_ACCOUNT_ID: 'acc9' }, fetch: fetchFn });
    await collectChunks((await fromEnv.stream({ model: 'cloudflare/@cf/qwen/qwen3-30b-a3b-fp8', messages: [] })).chunks);
    expect(calls.at(-1)).toEqual({ url: 'https://api.cloudflare.com/client/v4/accounts/acc9/ai/v1/chat/completions', auth: 'Bearer token2' });
    const missing = createApiProvider(cloudflare, { env: { CLOUDFLARE_API_KEY: 'token3' }, fetch: fetchFn });
    await expect(missing.stream({ model: 'cloudflare/@cf/qwen/qwen3-30b-a3b-fp8', messages: [] })).rejects.toThrow('needs the Account ID');
    expect(await verifyProviderKey(cloudflare, 'acc123:token', fetchFn)).toBe(1);
    expect(calls.at(-1)!.url).toStartWith('https://api.cloudflare.com/client/v4/accounts/acc123/ai/models/search');
    expect(accountEndpoint(definition('groq'), 'a:b').apiKey).toBe('a:b');
  });

  test('asks for the Account ID when adding a Cloudflare key and shows it in the overview', async () => {
    const saved: string[] = [];
    const answers = ['token', 'acc123'];
    const deps: AccountsCliDeps = {
      store: {
        list: () => [],
        addApiKey: input => {
          saved.push(input.apiKey);
          return { id: `${input.provider}-1`, provider: input.provider, email: input.label, password: '', method: 'api-key', token: input.apiKey };
        },
        remove: () => false,
      },
      askHidden: async () => answers.shift() ?? '',
      log: () => {},
      accountLabel: provider => apiKeyProvider(provider)?.account?.label,
    };
    await runAccountsCommand(['add', 'cloudflare', '--api-key'], deps);
    answers.push('acc9:token9');
    await runAccountsCommand(['add', 'cloudflare', '--api-key'], deps);
    expect(saved).toEqual(['acc123:token', 'acc9:token9']);
    const rows = buildOverview({ env: {}, credentials: () => [], deepseekAccounts: () => [], accountStates: () => [], signIn: () => undefined, webSites: [], apiKeyProviders: API_KEY_PROVIDERS });
    expect(rows.find(row => row.id === 'cloudflare')).toMatchObject({ accountLabel: 'Account ID', state: 'not-connected' });
  });

  test('xKiro lists only its free chat models and stays out of auto until enabled', async () => {
    const fetchFn = (async () => Response.json({ data: [
      { id: 'deepseek/deepseek-v4.1-flash:free', access_tier: 'free', modality: 'chat' },
      { id: 'cohere/command-a', access_tier: 'free', modality: 'chat' },
      { id: 'openai/gpt-6.1-sol', access_tier: 'paid', modality: 'chat' },
      { id: 'black-forest-labs/flux-3', access_tier: 'free', modality: 'image' },
    ] })) as unknown as typeof fetch;
    const provider = createApiProvider(definition('xkiro'), { env: { XKIRO_API_KEY: 'k' }, fetch: fetchFn });
    expect(await provider.listModels()).toEqual(['xkiro/deepseek/deepseek-v4.1-flash:free', 'xkiro/cohere/command-a']);
    expect(defaultAuto('xkiro')).toBeFalse();
    expect(defaultAuto('groq')).toBeTrue();
  });

  test('Token Harbor keeps only its free models and needs a Universal Key', async () => {
    const { fetchFn, calls } = upstream(['deepseek-v4-flash:free', 'claude-opus-5.5', 'mimo-v2.5:free', 'text-embedding-3-large:free']);
    expect(createApiProvider(definition('tokenharbor'), { env: {}, fetch: fetchFn }).health()).toEqual({ available: false, reason: 'TOKENHARBOR_API_KEY is not set; or run: bun run account add tokenharbor --api-key' });
    const provider = createApiProvider(definition('tokenharbor'), { env: { TOKENHARBOR_API_KEY: 'k' }, fetch: fetchFn });
    expect(await provider.listModels()).toEqual(['tokenharbor/deepseek-v4-flash:free', 'tokenharbor/mimo-v2.5:free']);
    await collectChunks((await provider.stream({ model: 'tokenharbor/deepseek-v4-flash:free', messages: [] })).chunks);
    expect(calls.at(-1)).toMatchObject({ url: 'https://tokenharbor.ai/v1/chat/completions', body: { model: 'deepseek-v4-flash:free' }, auth: 'Bearer k' });
    expect(defaultAuto('tokenharbor')).toBeTrue();
  });

  test('AIHubMix keeps only the free catalog and stays unavailable without a key', async () => {
    const { fetchFn, calls } = upstream(['coding-glm-5.3-free', 'gpt-6.1-sol', 'xiaomi-mimo-v2.6-pro-free', 'text-embedding-3-free']);
    expect(createApiProvider(definition('aihubmix'), { env: {}, fetch: fetchFn }).health()).toEqual({ available: false, reason: 'AIHUBMIX_API_KEY is not set; or run: bun run account add aihubmix --api-key' });
    const provider = createApiProvider(definition('aihubmix'), { env: { AIHUBMIX_API_KEY: 'k' }, fetch: fetchFn });
    expect(await provider.listModels()).toEqual(['aihubmix/coding-glm-5.3-free', 'aihubmix/xiaomi-mimo-v2.6-pro-free']);
    await collectChunks((await provider.stream({ model: 'aihubmix/coding-glm-5.3-free', messages: [] })).chunks);
    expect(calls.at(-1)).toMatchObject({ url: 'https://api.aihubmix.com/v1/chat/completions', body: { model: 'coding-glm-5.3-free' }, auth: 'Bearer k' });
    expect(defaultAuto('aihubmix')).toBeTrue();
  });

  test('AshnaAI serves chat models from its own base path and needs a key', async () => {
    const { fetchFn, calls } = upstream(['gpt-4o-mini', 'glm-5.3-flash', 'bge-m3', 'whisper-1']);
    expect(createApiProvider(definition('ashna'), { env: {}, fetch: fetchFn }).health()).toEqual({ available: false, reason: 'ASHNA_API_KEY is not set; or run: bun run account add ashna --api-key' });
    const provider = createApiProvider(definition('ashna'), { env: { ASHNA_API_KEY: 'k' }, fetch: fetchFn });
    expect(await provider.listModels()).toEqual(['ashna/gpt-4o-mini', 'ashna/glm-5.3-flash']);
    await collectChunks((await provider.stream({ model: 'ashna/gpt-4o-mini', messages: [] })).chunks);
    expect(calls.at(-1)).toMatchObject({ url: 'https://api.ashna.ai/v1/api/chat/completions', auth: 'Bearer k' });
    expect(defaultAuto('ashna')).toBeFalse();
  });

  test('NaraRouter needs a key and stays out of auto until enabled', async () => {
    const { fetchFn, calls } = upstream(['deepseek-v4-flash', 'nara-rerank-v3', 'bge-m3']);
    expect(createApiProvider(definition('nararouter'), { env: {}, fetch: fetchFn }).health()).toEqual({ available: false, reason: 'NARAROUTER_API_KEY is not set; or run: bun run account add nararouter --api-key' });
    const provider = createApiProvider(definition('nararouter'), { env: { NARAROUTER_API_KEY: 'k' }, fetch: fetchFn });
    expect(await provider.listModels()).toEqual(['nararouter/deepseek-v4-flash']);
    await collectChunks((await provider.stream({ model: 'nararouter/deepseek-v4-flash', messages: [] })).chunks);
    expect(calls.at(-1)).toMatchObject({ url: 'https://router.bynara.id/v1/chat/completions', auth: 'Bearer k' });
    expect(defaultAuto('nararouter')).toBeFalse();
  });
});
