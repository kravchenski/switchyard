import { Hono, type Context } from 'hono';

import type { ApiKeyCredential, Credential } from '../core/accounts/credential-store.ts';
import type { ProviderOverview } from '../core/accounts/overview.ts';
import { normalizeToken } from '../core/accounts/token.ts';
import type { CustomProvider } from '../providers/custom.ts';

export type SecretState = 'environment' | 'file' | 'env-file' | 'keyring' | 'missing' | 'locked';

interface AutoSettingsView {
    order: string[];
    models: Record<string, string>;
    agents: Record<string, boolean>;
}

interface AutoSettingsChange {
    order?: string[];
    model?: { chat: string; model: string };
    agents?: Record<string, boolean>;
}

export interface AdminDeps {
    store: {
        list(provider?: string): Credential[];
        addApiKey(input: ApiKeyCredential): Credential;
        remove(id: string): boolean;
    };
    isApiKeyProvider(provider: string): boolean;
    accountLabel(provider: string): string | undefined;
    verifyApiKey(provider: string, apiKey: string): Promise<number>;
    deepseek: {
        add(token: string): Promise<string>;
        list(): Array<{ id: string }>;
        remove(id: string): boolean;
    };
    overview(): ProviderOverview[];
    secret: { state(): SecretState; reset(): Promise<SecretState> };
    providerAuto(provider: string, on: boolean): boolean;
    customProviders: {
        list(): CustomProvider[];
        add(input: { id: string; label?: string; baseUrl: string }): CustomProvider;
        remove(id: string): boolean;
    };
    autoSettings(change: AutoSettingsChange): AutoSettingsView;
    installAgents(input: Record<string, unknown>): Promise<unknown>;
    changed(): Promise<void>;
    trusted(c: Context): boolean;
}

const DEFAULT_ACCOUNT = 'default';

function freeLabel(taken: string[]) {
    if (!taken.includes(DEFAULT_ACCOUNT)) return DEFAULT_ACCOUNT;
    let index = 2;
    while (taken.includes(`${DEFAULT_ACCOUNT}-${index}`)) index++;
    return `${DEFAULT_ACCOUNT}-${index}`;
}

function text(value: unknown) {
    return typeof value === 'string' ? value.trim() : '';
}

function failure(c: Context, status: 400 | 403 | 404, message: string) {
    return c.json({ error: { message, type: status === 403 ? 'permission_error' : 'invalid_request_error' } }, status);
}

async function body(c: Context): Promise<Record<string, unknown>> {
    const value = await c.req.json().catch(() => undefined);
    return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function isNativeClient(request: Request) {
    return !request.headers.has('origin') && !request.headers.has('sec-fetch-site');
}

export function createAdminRoutes(deps: AdminDeps) {
    const app = new Hono();

    app.use('*', async (c, next) => {
        if (!deps.trusted(c) || !isNativeClient(c.req.raw)) return failure(c, 403, 'Only the desktop app can change accounts and settings');
        return next();
    });

    app.onError((error, c) => c.json({ error: { message: error instanceof Error ? error.message : String(error), type: 'invalid_request_error' } }, 400));

    app.get('/accounts', c => c.json({
        secret: deps.secret.state(),
        accounts: [
            ...(deps.secret.state() === 'locked' ? [] : deps.store.list().map(({ id, provider, email }) => ({ id, provider, email }))),
            ...deps.deepseek.list().map(({ id }, index) => ({ id, provider: 'deepseek', email: `Token ${index + 1}` })),
        ],
        overview: deps.overview(),
    }));

    app.post('/accounts/keys', async (c) => {
        const input = await body(c);
        const provider = text(input.provider);
        if (!deps.isApiKeyProvider(provider)) return failure(c, 400, `Unknown provider: ${provider || '(none)'}`);
        let apiKey = text(input.apiKey);
        if (!apiKey) return failure(c, 400, 'API key is required');
        const accountLabel = deps.accountLabel(provider);
        if (accountLabel && !apiKey.includes(':')) {
            const account = text(input.account);
            if (!account) return failure(c, 400, `${accountLabel} is required`);
            apiKey = `${account}:${apiKey}`;
        }
        const models = await deps.verifyApiKey(provider, apiKey);
        const label = text(input.label) || freeLabel(deps.store.list(provider).map(credential => credential.email));
        const credential = deps.store.addApiKey({ provider, label, apiKey });
        await deps.changed();
        return c.json({ id: credential.id, label: credential.email, models });
    });

    app.post('/accounts/deepseek', async (c) => {
        const token = normalizeToken(text((await body(c)).token));
        if (!token) return failure(c, 400, 'Token is required');
        const id = await deps.deepseek.add(token);
        await deps.changed();
        return c.json({ id });
    });

    app.delete('/accounts/:id', async (c) => {
        const id = c.req.param('id');
        if (!deps.store.remove(id) && !deps.deepseek.remove(id)) return failure(c, 404, 'Account not found');
        await deps.changed();
        return c.json({ removed: c.req.param('id') });
    });

    app.post('/accounts/secret', async (c) => {
        const state = await deps.secret.reset();
        await deps.changed();
        return c.json({ secret: state });
    });

    app.put('/providers/:id/auto', async (c) => {
        const on = (await body(c)).on;
        if (typeof on !== 'boolean') return failure(c, 400, 'on must be true or false');
        const auto = deps.providerAuto(c.req.param('id'), on);
        await deps.changed();
        return c.json({ id: c.req.param('id'), auto });
    });

    app.get('/custom-providers', c => c.json({ providers: deps.customProviders.list() }));

    app.post('/custom-providers', async (c) => {
        const input = await body(c);
        const added = deps.customProviders.add({ id: text(input.id), baseUrl: text(input.baseUrl), label: text(input.label) || undefined });
        await deps.changed();
        return c.json(added);
    });

    app.delete('/custom-providers/:id', async (c) => {
        if (!deps.customProviders.remove(c.req.param('id'))) return failure(c, 404, 'Custom provider not found');
        await deps.changed();
        return c.json({ removed: c.req.param('id') });
    });

    app.get('/auto', c => c.json(deps.autoSettings({})));

    app.put('/auto', async (c) => {
        const input = await body(c);
        const change: AutoSettingsChange = {};
        if (Array.isArray(input.order)) change.order = input.order.filter((id): id is string => typeof id === 'string');
        const model = input.model as { chat?: unknown; model?: unknown } | undefined;
        if (model && typeof model.chat === 'string' && typeof model.model === 'string') change.model = { chat: model.chat, model: model.model };
        if (input.agents && typeof input.agents === 'object') {
            change.agents = Object.fromEntries(Object.entries(input.agents).filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean'));
        }
        const settings = deps.autoSettings(change);
        await deps.changed();
        return c.json(settings);
    });

    app.post('/agents', async (c) => c.json({ results: await deps.installAgents(await body(c)) }));

    return app;
}
