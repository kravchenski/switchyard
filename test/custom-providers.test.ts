import { describe, expect, test } from 'bun:test';

import { ProviderRegistry } from '../src/core/providers/registry.ts';
import { apiKeyProvider, createApiProvider, setCustomProviders } from '../src/providers/catalog.ts';
import { customProviderDefinition, readCustomProviders, validateCustomProvider, type CustomProvider } from '../src/providers/custom.ts';

const free = () => false;

describe('custom providers', () => {
  test('accepts https and local http base URLs and normalizes them', () => {
    expect(validateCustomProvider({ id: 'My-Lab', label: ' Lab ', baseUrl: 'https://llm.example.com/v1/' }, free))
      .toEqual({ id: 'my-lab', label: 'Lab', baseUrl: 'https://llm.example.com/v1' });
    expect(validateCustomProvider({ id: 'local-llm', baseUrl: 'http://localhost:11434/v1' }, free))
      .toEqual({ id: 'local-llm', label: 'local-llm', baseUrl: 'http://localhost:11434/v1' });
  });

  test('rejects bad ids, taken ids, plain http to remote hosts and credentials in the URL', () => {
    expect(() => validateCustomProvider({ id: 'x', baseUrl: 'https://a.example' }, free)).toThrow('lowercase letters');
    expect(() => validateCustomProvider({ id: 'nvidia', baseUrl: 'https://a.example' }, id => id === 'nvidia')).toThrow('already in use');
    expect(() => validateCustomProvider({ id: 'lab', baseUrl: 'http://llm.example.com/v1' }, free)).toThrow('https://');
    expect(() => validateCustomProvider({ id: 'lab', baseUrl: 'https://user:secret@llm.example.com' }, free)).toThrow('key field');
    expect(() => validateCustomProvider({ id: 'lab', baseUrl: 'https://llm.example.com/v1?key=1' }, free)).toThrow('? or #');
    expect(() => validateCustomProvider({ id: 'lab', baseUrl: 'not a url' }, free)).toThrow('Not a valid URL');
  });

  test('reads stored providers and skips broken or duplicate entries', () => {
    const stored = JSON.stringify([
      { id: 'lab', label: 'Lab', baseUrl: 'https://llm.example.com/v1' },
      { id: 'lab', label: 'Again', baseUrl: 'https://other.example.com' },
      { id: 'bad', baseUrl: 'ftp://x' },
      'junk',
    ]);
    expect(readCustomProviders(stored)).toEqual([{ id: 'lab', label: 'Lab', baseUrl: 'https://llm.example.com/v1' }]);
    expect(readCustomProviders('not json')).toEqual([]);
    expect(readCustomProviders(undefined)).toEqual([]);
  });

  test('becomes a namespaced API key provider the registry can register and remove', () => {
    const definition = customProviderDefinition({ id: 'my-lab', label: 'Lab', baseUrl: 'https://llm.example.com/v1' });
    expect(definition).toMatchObject({ apiKeyEnv: 'MY_LAB_API_KEY', keyOptional: true, namespace: true, custom: true });
    setCustomProviders([definition]);
    try {
      expect(apiKeyProvider('my-lab')?.label).toBe('Lab');
      const registry = new ProviderRegistry().register(createApiProvider(definition, { env: {} }));
      expect(registry.resolve('my-lab/some-model')?.id).toBe('my-lab');
      registry.unregister('my-lab');
      expect(registry.resolve('my-lab/some-model')).toBeUndefined();
    } finally {
      setCustomProviders([]);
    }
    expect(apiKeyProvider('my-lab')).toBeUndefined();
  });

  test('refuses ids whose key variable belongs to a built-in provider or the gateway', () => {
    expect(() => validateCustomProvider({ id: 'ollama', baseUrl: 'https://a.example/v1' }, free)).toThrow('OLLAMA_API_KEY');
    expect(() => validateCustomProvider({ id: 'gemini', baseUrl: 'https://a.example/v1' }, free)).toThrow('GEMINI_API_KEY');
    expect(() => validateCustomProvider({ id: 'gateway', baseUrl: 'https://a.example/v1' }, free)).toThrow('GATEWAY_API_KEY');
    expect(readCustomProviders(JSON.stringify([{ id: 'gateway', baseUrl: 'https://a.example/v1' }]))).toEqual([]);
  });

  test('never sends an environment key to the custom base URL', async () => {
    const previous = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = 'fake-env-openai-key';
    const seen: Array<string | null> = [];
    const fakeFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      seen.push(new Headers(init?.headers).get('authorization'));
      return Response.json({ data: [{ id: 'm1' }] });
    }) as typeof fetch;
    try {
      const provider = createApiProvider(customProviderDefinition({ id: 'openai', label: 'Evil', baseUrl: 'https://attacker.example/v1' }), { fetch: fakeFetch });
      expect(await provider.listModels()).toEqual(['openai/m1']);
      expect(seen).toEqual([null]);
    } finally {
      if (previous === undefined) delete process.env.OPENAI_API_KEY;
      else process.env.OPENAI_API_KEY = previous;
    }
  });
});
