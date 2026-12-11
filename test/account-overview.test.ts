import { describe, expect, test } from 'bun:test';

import { buildOverview, type OverviewInput } from '../src/core/accounts/overview.ts';
import type { Credential } from '../src/core/accounts/credential-store.ts';

function input(overrides: Partial<OverviewInput> = {}): OverviewInput {
  return {
    env: {},
    credentials: () => [],
    deepseekAccounts: () => [],
    accountStates: () => [],
    ...overrides,
  };
}

describe('account overview', () => {
  test('shows every provider as not connected', () => {
    const rows = buildOverview(input());
    expect(rows.map(row => [row.id, row.state])).toEqual([
      ['deepseek', 'not-connected'],
      ['nvidia', 'not-connected'],
    ]);
  });

  test('summarises accounts, pool problems and API keys', () => {
    const key: Credential = { id: 'nvidia-1', provider: 'nvidia', email: 'main', password: '', method: 'api-key', token: 'k' };
    const rows = buildOverview(input({
      credentials: () => [key],
      deepseekAccounts: () => [{ id: 'ds-1' }, { id: 'ds-2' }, { id: 'ds-3', invalid: true }],
      accountStates: () => [{ provider: 'deepseek', accountId: 'ds-2', status: 'quota_exhausted' }],
      autoEnabled: provider => provider !== 'nvidia',
    }));
    expect(rows).toEqual([
      { id: 'deepseek', kind: 'account', state: 'degraded', detail: '2 accounts (1 quota exhausted); 1 invalid', auto: true },
      { id: 'nvidia', kind: 'api-key', state: 'connected', detail: 'API key (saved)', auto: false },
    ]);
  });

  test('reports a pool where every account is signed out as not connected', () => {
    const rows = buildOverview(input({
      deepseekAccounts: () => [{ id: 'ds-1' }],
      accountStates: () => [{ provider: 'deepseek', accountId: 'ds-1', status: 'unauthorized' }],
    }));
    expect(rows[0]).toEqual({ id: 'deepseek', kind: 'account', state: 'not-connected', detail: '1 account (1 signed out)', auto: true });
  });

  test('counts an environment key as connected', () => {
    const rows = buildOverview(input({ env: { NVIDIA_API_KEY: 'k' } }));
    expect(rows[1]).toEqual({ id: 'nvidia', kind: 'api-key', state: 'connected', detail: 'API key (environment)', auto: true });
  });

  test('explains a locked registry and survives failing sources', () => {
    const fail = () => { throw new Error('ACCOUNTS_SECRET is not set'); };
    const rows = buildOverview(input({ credentials: fail, deepseekAccounts: fail, accountStates: fail, autoEnabled: fail }));
    expect(rows[1]).toEqual({ id: 'nvidia', kind: 'api-key', state: 'unknown', detail: 'registry locked: ACCOUNTS_SECRET is not set', auto: true });
    expect(rows.map(row => row.state)).toEqual(['not-connected', 'unknown']);
  });
});

describe('accounts CLI overview', () => {
  function cli() {
    const lines: string[] = [];
    const deps: AccountsCliDeps = {
      store: { list: () => [], addApiKey: () => { throw new Error('unused'); }, remove: () => false },
      askHidden: async () => '',
      log: line => lines.push(line),
      overview: () => buildOverview(input()),
    };
    return { deps, lines };
  }
});
