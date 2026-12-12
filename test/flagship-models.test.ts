import { describe, expect, test } from 'bun:test';

import { isFlagshipModel, modelStrength } from '../src/core/models/strength.ts';
import { createApiProvider, createNvidiaProvider, FREE_API_PROVIDERS } from '../src/providers/catalog.ts';

function modelsFetch(ids: string[]) {
  return (async () => Response.json({ data: ids.map(id => ({ id })) })) as unknown as typeof fetch;
}

const FLAGSHIPS = [
  'moonshotai/kimi-k3.1-pro',
  'z-ai/glm-5.3-flash',
  'glm-5.3',
  'minimaxai/minimax-m3.1-flash',
  'nvidia/nemotron-3-ultra-550b-a55b',
  'mistralai/mistral-large-4-1t-a52b',
  'deepseek-ai/deepseek-v4.1-flash',
  'deepseek/deepseek-v4-pro:free',
  'qwen/qwen4-max',
  'qwen3.8-max',
  'qwen3.7-plus',
  'qwen3-coder-plus',
  'models/gemini-3-pro',
  'gemini-3.1-flash',
  'openai/gpt-5',
  'xiaomi-mimo-v2.6-pro-free',
  'muse-ember-1.1:free',
  'meta/muse-ember-1.1:free',
];

const NOT_FLAGSHIPS = [
  'nvidia/nemotron-3.5-bolt-e4b',
  'nvidia/nemotron-3.5-lightning-30b-a3b',
  'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning',
  'nvidia/nemotron-3.5-super-vl-120b-a12b',
  'nvidia/ising-calibration-1.5-31b',
  'moonshotai/kimi-k2.6',
  'glm-4.7-flash',
  'zai-org/glm-4.7-flash',
  'minimaxai/minimax-m2.5',
  'deepseek-r1-distill-qwen-32b',
  'qwen/qwen3-30b-a3b-fp8',
  'qwen2.5-coder-32b-instruct',
  'llama-3.3-70b-instruct-fp8-fast',
  'gemma-4-26b-a4b-it',
  'openai/gpt-oss-120b',
  'mistralai/mistral-large-3',
  'gemini-3-flash-lite',
  'gemini-2.5-pro',
  'openai/gpt-5-mini',
  'gpt-4o',
  'mimo-v2.5:free',
  'mimo-v2.6-flash:free',
];

describe('flagship models', () => {
  test('accepts the current flagship of each family', () => {
    expect(FLAGSHIPS.filter(model => !isFlagshipModel(model))).toEqual([]);
  });

  test('counts every flagship as a strong model for the agent chain', () => {
    expect(FLAGSHIPS.filter(model => modelStrength(model) !== 0)).toEqual([]);
  });

  test('rejects small, older and non-chat models', () => {
    expect(NOT_FLAGSHIPS.filter(isFlagshipModel)).toEqual([]);
  });

  test('NVIDIA lists only the flagship chat models upstream returns', async () => {
    const provider = createNvidiaProvider({ env: { NVIDIA_API_KEY: 'k' }, fetch: modelsFetch([...NOT_FLAGSHIPS.filter(model => model.includes('/')), 'nvidia/nv-embed-v2', 'moonshotai/kimi-k3.1-pro', 'mistralai/mistral-large-4-1t-a52b']) });
    expect(await provider.listModels()).toEqual(['moonshotai/kimi-k3.1-pro', 'mistralai/mistral-large-4-1t-a52b']);
  });

  test('NVIDIA falls back to its flagships when discovery fails', async () => {
    const provider = createNvidiaProvider({ env: { NVIDIA_API_KEY: 'k' }, fetch: (async () => new Response('down', { status: 500 })) as unknown as typeof fetch });
    expect(await provider.listModels()).toEqual([
      'moonshotai/kimi-k3.1-pro',
      'z-ai/glm-5.3-flash',
      'minimaxai/minimax-m3.1-flash',
      'nvidia/nemotron-3-ultra-550b-a55b',
      'mistralai/mistral-large-4-1t-a52b',
    ]);
  });

  test('a provider with no flagship offers no models, not its small ones', async () => {
    const groq = FREE_API_PROVIDERS.find(provider => provider.id === 'groq')!;
    const provider = createApiProvider(groq, { env: { [groq.apiKeyEnv]: 'k' }, fetch: modelsFetch(['llama-3.3-70b-versatile', 'openai/gpt-oss-120b']) });
    expect(await provider.listModels()).toEqual([]);
  });

  test('a catalog provider without its own filter still offers only flagships', async () => {
    const plain = { id: 'plain', label: 'Plain', baseUrl: 'https://example.test/v1', apiKeyEnv: 'PLAIN_API_KEY', keyUrl: '', namespace: true };
    const provider = createApiProvider(plain, { env: { PLAIN_API_KEY: 'k' }, fetch: modelsFetch(['llama-3.3-70b', 'glm-5.3']) });
    expect(await provider.listModels()).toEqual(['plain/glm-5.3']);
    const offline = createApiProvider(plain, { env: { PLAIN_API_KEY: 'k' }, fetch: (async () => new Response('down', { status: 500 })) as unknown as typeof fetch });
    expect(await offline.listModels()).toEqual([]);
  });

  test('a custom provider keeps every model the user added it for', async () => {
    const provider = createApiProvider(
      { id: 'mine', label: 'Mine', baseUrl: 'https://example.test/v1', apiKeyEnv: 'MINE_API_KEY', keyUrl: '', namespace: true, custom: true, modelFilter: model => !model.includes('embed') },
      { fetch: modelsFetch(['llama-3.3-70b', 'text-embed-1']) },
      { list: provider => provider === 'mine' ? [{ method: 'api-key', token: 'k' }] : [] },
    );
    expect(await provider.listModels()).toEqual(['mine/llama-3.3-70b']);
  });
});
