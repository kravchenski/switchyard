import { describe, expect, test } from 'bun:test';

import type { Credential } from '../src/core/accounts/credential-store.ts';
import { createAdminRoutes, type AdminDeps } from '../src/gateway/admin.ts';
import type { CustomProvider } from '../src/providers/custom.ts';

function setup(overrides: Partial<AdminDeps> = {}) {
  const saved: Credential[] = [];
  const custom: CustomProvider[] = [];
  let tokens: string[] = [];
  let changes = 0;
  const deps: AdminDeps = {
    store: {
      list: provider => saved.filter(entry => !provider || entry.provider === provider),
      addApiKey: ({ provider, label, apiKey }) => {
        const credential: Credential = { id: `${provider}-${saved.length + 1}`, provider, email: label, password: '', method: 'api-key', token: apiKey };
        saved.push(credential);
        return credential;
      },
      remove: id => {
        const index = saved.findIndex(entry => entry.id === id);
        if (index === -1) return false;
        saved.splice(index, 1);
        return true;
      },
    },
    isApiKeyProvider: provider => ['nvidia', 'cloudflare'].includes(provider),
    accountLabel: provider => (provider === 'cloudflare' ? 'Account ID' : undefined),
    verifyApiKey: async (_provider, apiKey) => {
      if (apiKey.endsWith('bad')) throw new Error('Key rejected');
      return 12;
    },
    deepseek: {
      add: async () => {
        tokens = [...tokens, `deepseek_${tokens.length + 1}`];
        return tokens[tokens.length - 1]!;
      },
      list: () => tokens.map(id => ({ id })),
      remove: id => {
        const before = tokens.length;
        tokens = tokens.filter(token => token !== id);
        return tokens.length < before;
      },
    },
    overview: () => [],
    secret: { state: () => 'keyring', reset: async () => 'keyring' },
    providerAuto: (_provider, on) => on,
    customProviders: {
      list: () => custom,
      add: input => {
        if (!input.baseUrl) throw new Error('Base URL is required');
        const added = { id: input.id, label: input.label ?? input.id, baseUrl: input.baseUrl };
        custom.push(added);
        return added;
      },
      remove: id => custom.splice(custom.findIndex(entry => entry.id === id), 1).length === 1,
    },
    autoSettings: change => ({ order: change.order ?? ['deepseek'], models: {}, agents: { compact: change.agents?.compact ?? true } }),
    installAgents: async input => [{ agent: (input.agents as string[])[0], status: 'written' }],
    changed: async () => {
      changes++;
    },
    trusted: () => true,
    ...overrides,
  };
  const app = createAdminRoutes(deps);
  const call = (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
    app.request(path, { method, headers: { 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { call, saved, changes: () => changes };
}

describe('gateway admin API', () => {
  test('refuses every change from a caller on another machine', async () => {
    const admin = setup({ trusted: () => false });
    const added = await admin.call('POST', '/custom-providers', { id: 'evil', baseUrl: 'https://attacker.example/v1' });
    expect(added.status).toBe(403);
    expect((await admin.call('GET', '/accounts')).status).toBe(403);
    expect(admin.changes()).toBe(0);
  });

  test('verifies a key, saves it under a free label and refreshes the gateway', async () => {
    const admin = setup();
    const first = await admin.call('POST', '/accounts/keys', { provider: 'nvidia', apiKey: ' nvapi-1 ' });
    expect(await first.json()).toEqual({ id: 'nvidia-1', label: 'default', models: 12 });
    const second = await admin.call('POST', '/accounts/keys', { provider: 'nvidia', apiKey: 'nvapi-2' });
    expect((await second.json()).label).toBe('default-2');
    expect(admin.saved.map(entry => entry.token)).toEqual(['nvapi-1', 'nvapi-2']);
    expect(admin.changes()).toBe(2);
    const listed = await (await admin.call('GET', '/accounts')).json();
    expect(listed.accounts).toEqual([{ id: 'nvidia-1', provider: 'nvidia', email: 'default' }, { id: 'nvidia-2', provider: 'nvidia', email: 'default-2' }]);
    expect(JSON.stringify(listed)).not.toContain('nvapi');
  });

  test('does not save a rejected key, an unknown provider or a key without its account', async () => {
    const admin = setup();
    const rejected = await admin.call('POST', '/accounts/keys', { provider: 'nvidia', apiKey: 'bad' });
    expect(rejected.status).toBe(400);
    expect((await rejected.json()).error.message).toBe('Key rejected');
    expect((await admin.call('POST', '/accounts/keys', { provider: 'nope', apiKey: 'k' })).status).toBe(400);
    const missing = await admin.call('POST', '/accounts/keys', { provider: 'cloudflare', apiKey: 'k' });
    expect((await missing.json()).error.message).toBe('Account ID is required');
    await admin.call('POST', '/accounts/keys', { provider: 'cloudflare', apiKey: 'k', account: 'acc' });
    expect(admin.saved.map(entry => entry.token)).toEqual(['acc:k']);
  });

  test('refuses requests from web pages and extensions', async () => {
    const admin = setup();
    const fromPage = await admin.call('POST', '/accounts/keys', { provider: 'nvidia', apiKey: 'k' }, { origin: 'http://localhost:5173' });
    expect(fromPage.status).toBe(403);
    expect((await admin.call('GET', '/accounts', undefined, { 'sec-fetch-site': 'same-origin' })).status).toBe(403);
    expect(admin.saved).toEqual([]);
  });

  test('removes accounts and reports a missing one', async () => {
    const admin = setup();
    await admin.call('POST', '/accounts/keys', { provider: 'nvidia', apiKey: 'k' });
    expect((await admin.call('DELETE', '/accounts/nvidia-1')).status).toBe(200);
    expect((await admin.call('DELETE', '/accounts/nvidia-1')).status).toBe(404);
  });

  test('adds a DeepSeek token and refuses an empty one', async () => {
    const admin = setup();
    expect(await (await admin.call('POST', '/accounts/deepseek', { token: '"tok"' })).json()).toEqual({ id: 'deepseek_1' });
    expect((await admin.call('POST', '/accounts/deepseek', { token: ' ' })).status).toBe(400);
  });

  test('lists a saved DeepSeek token and removes it', async () => {
    const admin = setup();
    await admin.call('POST', '/accounts/deepseek', { token: 'tok' });
    const listed = await (await admin.call('GET', '/accounts')).json();
    expect(listed.accounts).toEqual([{ id: 'deepseek_1', provider: 'deepseek', email: 'Token 1' }]);
    expect(JSON.stringify(listed)).not.toContain('tok"');
    expect((await admin.call('DELETE', '/accounts/deepseek_1')).status).toBe(200);
    expect((await (await admin.call('GET', '/accounts')).json()).accounts).toEqual([]);
    expect((await admin.call('DELETE', '/accounts/deepseek_1')).status).toBe(404);
  });

  test('adds, lists and removes custom providers', async () => {
    const admin = setup();
    expect((await admin.call('POST', '/custom-providers', { id: 'mine', baseUrl: 'https://llm.example/v1', label: 'Mine' })).status).toBe(200);
    expect((await (await admin.call('GET', '/custom-providers')).json()).providers).toEqual([{ id: 'mine', label: 'Mine', baseUrl: 'https://llm.example/v1' }]);
    expect((await admin.call('POST', '/custom-providers', { id: 'other' })).status).toBe(400);
    expect((await admin.call('DELETE', '/custom-providers/mine')).status).toBe(200);
    expect((await admin.call('DELETE', '/custom-providers/mine')).status).toBe(404);
  });

  test('changes auto settings and the provider auto switch', async () => {
    const admin = setup();
    const settings = await (await admin.call('PUT', '/auto', { order: ['deepseek', 7], agents: { compact: false, rtk: 'on' } })).json();
    expect(settings).toEqual({ order: ['deepseek'], models: {}, agents: { compact: false } });
    expect(await (await admin.call('PUT', '/providers/nvidia/auto', { on: false })).json()).toEqual({ id: 'nvidia', auto: false });
    expect((await admin.call('PUT', '/providers/nvidia/auto', { on: 'yes' })).status).toBe(400);
  });

  test('installs agent configs', async () => {
    const admin = setup();
    expect(await (await admin.call('POST', '/agents', { agents: ['pi'] })).json()).toEqual({ results: [{ agent: 'pi', status: 'written' }] });
  });
});
