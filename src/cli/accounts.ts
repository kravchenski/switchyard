import type { ApiKeyCredential, Credential } from '../core/accounts/credential-store.ts';
import { normalizeToken } from '../core/accounts/token.ts';
import { formatOverview, type ProviderOverview } from './overview.ts';
import { API_KEY_PROVIDERS as API_KEY_DEFINITIONS, apiKeyProvider } from '../providers/catalog.ts';
import type { CustomProvider } from '../providers/custom.ts';

export interface AccountsCliDeps {
  store: {
    list(provider?: string): Credential[];
    addApiKey(input: ApiKeyCredential): Credential;
    remove(id: string): boolean;
  };
  askHidden: (question: string) => Promise<string>;
  log: (line: string) => void;
  verifyApiKey?: (provider: string, apiKey: string) => Promise<number>;
  accountLabel?: (provider: string) => string | undefined;
  addDeepSeekToken?: (token: string) => Promise<string>;
  overview?: () => ProviderOverview[];
  initSecret?: () => Promise<string>;
  resetSecret?: () => Promise<string>;
  secretSource?: () => Promise<string>;
  showSecret?: () => Promise<string>;
  providerAuto?: (provider: string, auto?: boolean) => boolean;
  customProviders?: {
    list(): CustomProvider[];
    add(input: { id: string; label?: string; baseUrl: string }): CustomProvider;
    remove(id: string): boolean;
  };
  autoSettings?: (change: { order?: string; model?: { chat: string; model: string }; agents?: Record<string, string | undefined> }) => { order: string[]; models?: Record<string, string>; agents?: Record<string, boolean> };
}

const API_KEY_PROVIDERS = new Set(API_KEY_DEFINITIONS.map(provider => provider.id));

const DEFAULT_ACCOUNT = 'default';

function freeLabel(taken: string[]) {
    if (!taken.includes(DEFAULT_ACCOUNT)) return DEFAULT_ACCOUNT;
    let index = 2;
    while (taken.includes(`${DEFAULT_ACCOUNT}-${index}`)) index++;
    return `${DEFAULT_ACCOUNT}-${index}`;
}

const ACCOUNTS_USAGE = `Usage: bun run account <command>

  (no command) [--json]                           Show every provider and whether it is connected
  init                                            Create ACCOUNTS_SECRET in the secret file and the system keyring (moves it out of .env)
  init --reset                                    Back up the encrypted vault and create a new secret; saved API keys must be added again
  secret [--show]                                 Show where ACCOUNTS_SECRET is loaded from; --show prints its value for a backup
  provider <id> [--auto on|off]                   Show or change whether model=auto may use a provider
  auto [--order <id,...>] [--model <chat>=<model|fastest>] [--compact on|off] [--tools on|off] [--rtk on|off]
                                                  Show or change model=auto (order of the web chats;
                                                  the model each web chat uses, e.g. deepseek=deepseek-reasoner)
                                                  and coding agent requests (--compact trims tool output,
                                                  --tools keeps only the tools a request needs,
                                                  --rtk runs the agent's shell commands through rtk)
  custom                                          List custom OpenAI-compatible providers
  custom add <id> --url <base-url> [--name <name>]
                                                  Add a custom OpenAI-compatible provider (https, or http on localhost);
                                                  then save its key with: add <id> --api-key
  custom remove <id>                              Delete a custom provider and its saved keys
  add <provider> --api-key [--label <name>]       Save an API key (the key is always prompted)
  list [provider]                                 List saved API keys
  remove <id>                                     Delete a saved API key
  test <id>                                       Check a saved API key
  token deepseek                                  Add a DeepSeek web chat account with the userToken from your browser
                                                  (the token is prompted)

API key providers: ${[...API_KEY_PROVIDERS].join(', ')}`;

function option(args: string[], name: string) {
  const index = args.indexOf(name);
  return index === -1 ? undefined : args[index + 1];
}

function requireProvider(provider: string | undefined) {
  if (!provider || !apiKeyProvider(provider)) throw new Error(`Unknown provider: ${provider ?? '(none)'}\n\n${ACCOUNTS_USAGE}`);
  return provider;
}

export async function runAccountsCommand(args: string[], deps: AccountsCliDeps) {
  const [command, target] = args;

  if ((command === undefined || command === '--json' || command === 'overview') && deps.overview) {
    const rows = deps.overview();
    deps.log(args.includes('--json') ? JSON.stringify(rows, null, 2) : formatOverview(rows));
    return 0;
  }

  if (command === 'init' && deps.initSecret) {
    if (args.includes('--reset')) {
      if (!deps.resetSecret) throw new Error('Resetting the credential vault is not supported');
      deps.log(await deps.resetSecret());
    } else {
      deps.log(await deps.initSecret());
    }
    return 0;
  }

  if (command === 'provider' && target && deps.providerAuto) {
    const value = option(args, '--auto');
    if (value !== undefined && value !== 'on' && value !== 'off') throw new Error('Use --auto on or --auto off');
    const auto = deps.providerAuto(target, value === undefined ? undefined : value === 'on');
    deps.log(`${target} auto: ${auto ? 'on' : 'off'}`);
    return 0;
  }

  if (command === 'custom' && deps.customProviders) {
    const action = args[1];
    if (action === 'add') {
      const url = option(args, '--url');
      if (!args[2] || !url) throw new Error('Usage: bun run account custom add <id> --url <base-url> [--name <name>]');
      const added = deps.customProviders.add({ id: args[2], baseUrl: url, label: option(args, '--name') });
      deps.log(`Added custom provider ${added.id} (${added.baseUrl})`);
      return 0;
    }
    if (action === 'remove') {
      if (!args[2]) throw new Error('Usage: bun run account custom remove <id>');
      if (!deps.customProviders.remove(args[2])) throw new Error(`Unknown custom provider: ${args[2]}`);
      deps.log(`Removed custom provider ${args[2]}`);
      return 0;
    }
    const providers = deps.customProviders.list();
    if (!providers.length) deps.log('No custom providers');
    for (const provider of providers) deps.log(`${provider.id}\t${provider.label}\t${provider.baseUrl}`);
    return 0;
  }

  if (command === 'auto' && deps.autoSettings) {
    const chosen = option(args, '--model');
    const [chat, model] = chosen?.split(/=(.*)/s) ?? [];
    if (chosen !== undefined && (!chat || !model)) throw new Error('Use --model <chat>=<model>, or <chat>=fastest');
    const current = deps.autoSettings({ order: option(args, '--order'), ...(chat && model ? { model: { chat, model } } : {}), agents: { compact: option(args, '--compact'), tools: option(args, '--tools'), rtk: option(args, '--rtk') } });
    deps.log(`web order: ${current.order.join(',')}`);
    for (const [id, model] of Object.entries(current.models ?? {})) deps.log(`web model ${id}: ${model}`);
    for (const [name, on] of Object.entries(current.agents ?? {})) deps.log(`agents ${name}: ${on ? 'on' : 'off'}`);
    return 0;
  }

  if (command === 'secret' && deps.secretSource) {
    if (args.includes('--show') && deps.showSecret) {
      deps.log(await deps.showSecret());
      return 0;
    }
    deps.log(`ACCOUNTS_SECRET: ${await deps.secretSource()}`);
    return 0;
  }

  if (command === 'token' && target === 'deepseek' && deps.addDeepSeekToken) {
    deps.log('Sign in at chat.deepseek.com in your usual browser, then open DevTools (F12) > Application > Local Storage > https://chat.deepseek.com and copy "userToken".');
    deps.log('The token gives full access to the account.');
    const token = normalizeToken(await deps.askHidden('userToken (hidden): '));
    if (!token) throw new Error('No token entered');
    deps.log(`chat.deepseek.com: signed in with the token as ${await deps.addDeepSeekToken(token)}`);
    return 0;
  }

  if (command === 'add' && args.includes('--api-key')) {
    const provider = requireProvider(target);
    const label = option(args, '--label') ?? freeLabel(deps.store.list(provider).map(credential => credential.email));
    let apiKey = (await deps.askHidden('API key: ')).trim();
    if (!apiKey) throw new Error('API key is required');
    const accountLabel = deps.accountLabel?.(provider);
    if (accountLabel && !apiKey.includes(':')) {
      const account = (await deps.askHidden(`${accountLabel}: `)).trim();
      if (!account) throw new Error(`${accountLabel} is required`);
      apiKey = `${account}:${apiKey}`;
    }
    if (!args.includes('--no-verify') && deps.verifyApiKey) {
      deps.log(`Key works: ${await deps.verifyApiKey(provider, apiKey)} models available`);
    }
    const credential = deps.store.addApiKey({ provider, label, apiKey });
    deps.log(`Saved ${credential.id} (${credential.email})`);
    return 0;
  }

  if (command === 'add') {
    requireProvider(target);
    throw new Error(`Use: bun run account add ${target} --api-key`);
  }

  if (command === 'list') {
    const credentials = deps.store.list(target);
    if (!credentials.length) deps.log('No saved accounts.');
    for (const credential of credentials) deps.log(`${credential.id}\t${credential.provider}\t${credential.email}`);
    return 0;
  }

  if (command === 'remove' && target) {
    const removed = deps.store.remove(target);
    deps.log(removed ? `Removed ${target}` : `Account not found: ${target}`);
    return removed ? 0 : 1;
  }

  if (command === 'test' && target) {
    const credential = deps.store.list().find(entry => entry.id === target);
    if (!credential) {
      deps.log(`Account not found: ${target}`);
      return 1;
    }
    if (credential.method === 'api-key') {
      if (!deps.verifyApiKey || !credential.token) throw new Error('API key checks are not available');
      deps.log(`OK ${credential.email}: ${await deps.verifyApiKey(credential.provider, credential.token)} models available`);
      return 0;
    }
    deps.log(`${credential.email} is not an API key; nothing to check`);
    return 1;
  }

  deps.log(ACCOUNTS_USAGE);
  return command === undefined || command === 'help' || command === '--help' ? 0 : 1;
}
