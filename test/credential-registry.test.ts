import { describe, expect, test } from 'bun:test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { CredentialStore, savedApiKey } from '../src/core/accounts/credential-store.ts';
import { createNvidiaProvider, verifyNvidiaKey } from '../src/providers/catalog.ts';

const SECRET = 'correct horse battery staple';

function tempDir() {
  return mkdtempSync(join(tmpdir(), 'registry-'));
}

function cli(verify: AccountsCliDeps['verifyApiKey'] = async () => 82) {
  const lines: string[] = [];
  const store = new CredentialStore(join(tempDir(), 'credentials.enc'), SECRET);
  const deps: AccountsCliDeps = {
    store,
    askHidden: async () => '  nvapi-secret  ',
    log: line => lines.push(line),
    verifyApiKey: verify,
  };
  return { deps, lines, store };
}

describe('credential registry', () => {
  test('stores API keys next to other accounts and finds them by provider', () => {
    const store = new CredentialStore(join(tempDir(), 'credentials.enc'), SECRET);
    store.add({ provider: 'qwen', email: 'a@example.com', password: 'pw' });
    const key = store.addApiKey({ provider: 'nvidia', label: 'Main', apiKey: ' nvapi-1 ' });
    expect(key).toMatchObject({ provider: 'nvidia', email: 'main', method: 'api-key', token: 'nvapi-1' });
    expect(store.list().map(entry => entry.provider)).toEqual(['qwen', 'nvidia']);
    expect(savedApiKey(store, 'nvidia')).toBe('nvapi-1');
    expect(savedApiKey(store, 'qwen')).toBeUndefined();
    expect(() => store.addApiKey({ provider: 'nvidia', label: 'main', apiKey: 'x' })).toThrow('already exists');
    expect(() => store.addApiKey({ provider: 'nvidia', label: 'other', apiKey: ' ' })).toThrow('required');
    expect(() => store.addApiKey({ provider: 'nvidia', label: 'second', apiKey: 'nvapi-1' })).toThrow('This API key is already saved for nvidia');
    expect(store.addApiKey({ provider: 'nvidia', label: 'second', apiKey: 'nvapi-2' })).toMatchObject({ email: 'second', token: 'nvapi-2' });
  });

  test('returns no saved key when the registry cannot be opened', () => {
    const store = new CredentialStore(join(tempDir(), 'credentials.enc'), undefined);
    expect(savedApiKey({ list: () => { throw new Error('ACCOUNTS_SECRET is not set'); } }, 'nvidia')).toBeUndefined();
    expect(() => store.addApiKey({ provider: 'nvidia', label: 'a', apiKey: 'k' })).toThrow('ACCOUNTS_SECRET');
  });

  test('NVIDIA uses a saved key when the environment has none', async () => {
    const calls: string[] = [];
    const fetchFn = (async (_url: string, init: RequestInit) => {
      calls.push(String((init.headers as Record<string, string>).Authorization));
      return new Response('data: [DONE]\n\n');
    }) as unknown as typeof fetch;
    const nvidia = createNvidiaProvider({ env: {}, fetch: fetchFn }, { list: () => [{ method: 'api-key', token: 'saved-key' }] });
    expect(nvidia.health()).toEqual({ available: true });
    await nvidia.stream({ model: 'nvidia/nemotron-3-super-120b-a12b', messages: [] });
    expect(calls).toEqual(['Bearer saved-key']);
    const envFirst = createNvidiaProvider({ env: { NVIDIA_API_KEY: 'env-key' }, fetch: fetchFn }, { list: () => [{ method: 'api-key', token: 'saved-key' }] });
    await envFirst.stream({ model: 'nvidia/nemotron-3-super-120b-a12b', messages: [] });
    expect(calls[1]).toBe('Bearer env-key');
  });

  test('checks an NVIDIA key against the model list', async () => {
    const ok = (async () => Response.json({ data: [{}, {}, {}] })) as unknown as typeof fetch;
    const denied = (async () => new Response('bad key', { status: 401 })) as unknown as typeof fetch;
    expect(await verifyNvidiaKey('k', ok)).toBe(3);
    await expect(verifyNvidiaKey('k', denied)).rejects.toThrow('NVIDIA key check failed: 401');
  });
});

describe('accounts CLI API keys', () => {
});
