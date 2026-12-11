import { describe, expect, test } from 'bun:test';

import { runAccountsCommand, type AccountsCliDeps } from '../src/cli/accounts.ts';
import type { Credential } from '../src/core/accounts/credential-store.ts';

function harness() {
  const saved: Credential[] = [];
  const lines: string[] = [];
  const deps: AccountsCliDeps = {
    store: {
      list: provider => saved.filter(entry => !provider || entry.provider === provider),
      addApiKey: input => {
        const credential: Credential = { id: `${input.provider}-${saved.length + 1}`, provider: input.provider, email: input.label, password: '', method: 'api-key', token: input.apiKey };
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
    askHidden: async () => 'nvapi-secret',
    log: line => lines.push(line),
    verifyApiKey: async () => 3,
  };
  return { deps, saved, lines };
}

describe('accounts CLI', () => {
  test('names a second key without a label default-2 instead of refusing it', async () => {
    const { deps, saved } = harness();
    await runAccountsCommand(['add', 'openrouter', '--api-key', '--no-verify'], deps);
    await runAccountsCommand(['add', 'openrouter', '--api-key', '--no-verify'], deps);
    await runAccountsCommand(['add', 'nvidia', '--api-key', '--no-verify'], deps);
    expect(saved.map(entry => `${entry.provider} ${entry.email}`)).toEqual(['openrouter default', 'openrouter default-2', 'nvidia default']);
  });

  test('lists saved keys without printing them, checks and removes them by id', async () => {
    const { deps, lines } = harness();
    await runAccountsCommand(['add', 'nvidia', '--api-key', '--label', 'main', '--no-verify'], deps);
    lines.length = 0;
    await runAccountsCommand(['list'], deps);
    expect(lines).toEqual(['nvidia-1\tnvidia\tmain']);
    expect(lines.join('\n')).not.toContain('nvapi-secret');
    expect(await runAccountsCommand(['test', 'nvidia-1'], deps)).toBe(0);
    expect(lines.at(-1)).toBe('OK main: 3 models available');
    expect(await runAccountsCommand(['remove', 'nvidia-1'], deps)).toBe(0);
    expect(await runAccountsCommand(['remove', 'nvidia-1'], deps)).toBe(1);
    expect(await runAccountsCommand(['test', 'nvidia-1'], deps)).toBe(1);
  });


  test('saves a pasted DeepSeek token without a browser', async () => {
    const { deps, lines } = harness();
    const saved: string[] = [];
    deps.askHidden = async () => '{"value":"ds-token","__version":"0"}';
    deps.addDeepSeekToken = async token => {
      if (token !== 'ds-token') throw new Error('DeepSeek did not accept this token: HTTP 401');
      saved.push(token);
      return 'deepseek_1';
    };

    expect(await runAccountsCommand(['token', 'deepseek'], deps)).toBe(0);
    expect(saved).toEqual(['ds-token']);
    expect(lines.at(-1)).toBe('chat.deepseek.com: signed in with the token as deepseek_1');
    expect(lines.join('\n')).not.toContain('ds-token');

    deps.askHidden = async () => 'other';
    await expect(runAccountsCommand(['token', 'deepseek'], deps)).rejects.toThrow('HTTP 401');
    deps.askHidden = async () => ' ';
    await expect(runAccountsCommand(['token', 'deepseek'], deps)).rejects.toThrow('No token entered');
  });

  test('rejects unknown providers and commands and points to the API key flag', async () => {
    const { deps } = harness();
    await expect(runAccountsCommand(['add', 'qwen'], deps)).rejects.toThrow('Unknown provider: qwen');
    await expect(runAccountsCommand(['add', 'nvidia'], deps)).rejects.toThrow('Use: bun run account add nvidia --api-key');
    expect(await runAccountsCommand(['explode'], deps)).toBe(1);
    expect(await runAccountsCommand([], deps)).toBe(0);
  });
});
