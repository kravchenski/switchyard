#!/usr/bin/env bun

import fs from 'node:fs';

import { runAccountsCommand } from '../src/cli/accounts.ts';
import { openCredentialStore, CREDENTIALS_FILE } from '../src/core/accounts/credential-store.ts';
import { apiKeyProvider, apiKeyProviders, defaultAuto, setCustomProviders, verifyProviderKey } from '../src/providers/catalog.ts';
import { CUSTOM_PROVIDERS_SETTING, customProviderDefinition, readCustomProviders, validateCustomProvider, type CustomProvider } from '../src/providers/custom.ts';
import { askHidden } from '../src/utils/hiddenPrompt.ts';
import type { Database } from 'bun:sqlite';
import { loadGatewaySetting, loadProviderSetting, openDatabase, saveGatewaySetting, saveProviderSetting } from '../src/core/store/database.ts';
import { ProviderSettings } from '../src/core/providers/settings.ts';
import { AGENT_OPTIONS, GatewaySettings, type AgentOption } from '../src/core/settings/gateway-settings.ts';
import { buildOverview } from '../src/cli/overview.ts';
import { INIT_MESSAGES, initAccountsSecret, resetAccountsSecret } from '../src/cli/accounts-secret.ts';
import { loadAccountsSecret, systemKeyring, accountsSecret, accountsSecretFile } from '../src/core/secrets/accounts-secret.ts';
import { accountStates } from '../src/core/status.ts';
import { addDeepSeekAccount, loadDeepSeekAccounts } from '../src/providers/deepseek/accounts.ts';
import { checkDeepSeekToken } from '../src/providers/deepseek/auth.ts';

function withDb<T>(run: (db: Database) => T) {
  const db = openDatabase();
  try {
    return run(db);
  } finally {
    db.close();
  }
}

const environmentSecret = process.env.ACCOUNTS_SECRET;
const secretFile = accountsSecretFile();
const secretSource = await loadAccountsSecret(systemKeyring, process.env, secretFile, CREDENTIALS_FILE);
const store = openCredentialStore();
const secretState = () => (secretSource === 'missing' && fs.existsSync(CREDENTIALS_FILE) ? 'locked' : secretSource);

function loadCustomProviders() {
  return withDb(db => readCustomProviders(loadGatewaySetting(db, CUSTOM_PROVIDERS_SETTING)));
}

function saveCustomProviders(providers: CustomProvider[]) {
  withDb(db => saveGatewaySetting(db, CUSTOM_PROVIDERS_SETTING, JSON.stringify(providers)));
  setCustomProviders(providers.map(customProviderDefinition));
}

setCustomProviders(loadCustomProviders().map(customProviderDefinition));

try {
  process.exitCode = await runAccountsCommand(process.argv.slice(2), {
    store,
    askHidden,
    log: line => console.log(line),
    initSecret: async () => INIT_MESSAGES[await initAccountsSecret({ secretFile, envFile: '.env', env: { ACCOUNTS_SECRET: environmentSecret }, keyring: systemKeyring, credentialsFile: CREDENTIALS_FILE })],
    resetSecret: async () => {
      const backup = await resetAccountsSecret({ secretFile, envFile: '.env', env: {}, keyring: systemKeyring, credentialsFile: CREDENTIALS_FILE });
      return `${backup ? `Encrypted vault backed up to: ${backup}. ` : ''}Created a new ACCOUNTS_SECRET. Add your API keys again and restart the gateway.`;
    },
    secretSource: async () => secretState(),
    showSecret: async () => {
      const value = accountsSecret({});
      if (!value) throw new Error('ACCOUNTS_SECRET is not available. Run: bun run account init');
      return `Secret file: ${secretFile}\nACCOUNTS_SECRET=${value}`;
    },
    autoSettings: change => withDb(db => {
      const settings = new GatewaySettings({ load: key => loadGatewaySetting(db, key), save: (key, value) => saveGatewaySetting(db, key, value) });
      if (change.order !== undefined) settings.setWebOrder(change.order);
      if (change.model) settings.setWebModel(change.model.chat, change.model.model);
      for (const [name, value] of Object.entries(change.agents ?? {})) if (value !== undefined) settings.setAgentOption(name, value);
      return {
        order: settings.webOrder(),
        models: settings.webModels(),
        agents: Object.fromEntries(Object.keys(AGENT_OPTIONS).map(name => [name, settings.agentOption(name as AgentOption)])),
      };
    }),
    customProviders: {
      list: loadCustomProviders,
      add: input => {
        const providers = loadCustomProviders();
        const reserved = new Set(['deepseek', 'auto', 'vision', 'agent']);
        const added = validateCustomProvider(input, id => reserved.has(id) || Boolean(apiKeyProvider(id)));
        saveCustomProviders([...providers, added]);
        return added;
      },
      remove: id => {
        const providers = loadCustomProviders();
        if (!providers.some(provider => provider.id === id)) return false;
        for (const entry of store.list().filter(entry => entry.provider === id)) store.remove(entry.id);
        saveCustomProviders(providers.filter(provider => provider.id !== id));
        return true;
      },
    },
    providerAuto: (provider, auto) => {
      const known = new Set(['deepseek', ...apiKeyProviders().map(entry => entry.id)]);
      if (!known.has(provider)) throw new Error(`Unknown provider: ${provider}`);
      const db = openDatabase();
      try {
        const settings = new ProviderSettings({ load: id => loadProviderSetting(db, id), save: setting => saveProviderSetting(db, setting) }, Date.now, defaultAuto);
        return auto === undefined ? settings.autoEnabled(provider) : settings.setAuto(provider, auto).auto;
      } finally {
        db.close();
      }
    },
    overview: () => {
      const db = openDatabase();
      try {
        return buildOverview({
          env: process.env,
          credentials: () => store.list(),
          deepseekAccounts: loadDeepSeekAccounts,
          accountStates: () => accountStates(db),
          apiKeyProviders: apiKeyProviders(),
          autoEnabled: provider => loadProviderSetting(db, provider)?.auto ?? defaultAuto(provider),
        });
      } finally {
        db.close();
      }
    },
    addDeepSeekToken: async token => {
      const rejected = await checkDeepSeekToken(token);
      if (rejected) throw new Error(`DeepSeek did not accept this token: ${rejected}`);
      const id = loadDeepSeekAccounts().find(account => account.token === token)?.id ?? `deepseek_${Date.now()}`;
      addDeepSeekAccount({ id, token, cookies: [], invalid: false, resetAt: null });
      return id;
    },
    verifyApiKey: (provider, apiKey) => {
      const definition = apiKeyProvider(provider);
      if (!definition) throw new Error(`API keys are not supported for ${provider}`);
      return verifyProviderKey(definition, apiKey);
    },
    accountLabel: provider => apiKeyProvider(provider)?.account?.label,
  });
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
