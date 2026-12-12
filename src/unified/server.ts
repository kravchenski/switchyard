import { Hono, type Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { bodyLimit } from 'hono/body-limit';
import { loadConfig } from '../config.ts';
import { serve } from 'bun';
import { upgradeWebSocket, websocket } from 'hono/bun';
import crypto from 'crypto';

import { isEmptyToolCallResponse } from '../providers/deepseek/client.ts';
import { conversationalShellText, describesShellCommand, stripEmptyFences, stripLeadingCallTail, hasFabricatedTranscript, isBrokenToolCall, parseToolCallJson, recoverBrokenBashToolCall, stripFabricatedTranscript, stripRejectedToolCalls, toolsToPrompt } from '../core/tools/tool-calls.ts';
import { bearerToken, isExtensionOrigin, isFromWebPage, isJsonRequest, isLocalPeer, isLocalRequest, isSameOrigin, parseOrigins, parsePeers, tokenMatches } from '../gateway/security.ts';
import { chatResponseToResponses, responsesToChatRequest } from '../gateway/responses.ts';
import { ResponsesStreamTranslator } from '../gateway/responses-stream.ts';
import { anthropicError, anthropicToChatRequest, chatToAnthropicMessage, estimateInputTokens } from '../api/anthropic/messages.ts';
import { AnthropicStreamTranslator } from '../api/anthropic/stream.ts';
import { readLines } from '../core/streaming/sse.ts';
import type { ChatMessage, ChatRequest, ProviderStream, ToolCall } from '../core/providers/provider.ts';
import { ProviderRegistry, type ModelEntry } from '../core/providers/registry.ts';
import { checkAllModels, checkProviderModels } from '../core/models/model-check.ts';
import { DecisionLog } from '../core/router/decisions.ts';
import { compactToolResults } from '../core/agents/compact.ts';
import { restoreShellCalls, rewriteShellCalls, rtkRewriter, type RtkRewrite } from '../core/agents/rtk.ts';
import { TOOL_SELECTION_THRESHOLD, ToolSelector } from '../core/agents/tools.ts';
import { AGENT_BEHAVIOR } from '../core/agents/behavior.ts';
import { decide, readDecisionRequest, type DecisionAnswer, type DecisionRequest } from '../core/decisions/engine.ts';
import { decisionBudget, DecisionCompletion } from '../core/decisions/completion.ts';
import { rankModels } from '../core/models/stats.ts';
import type { ImageProvider } from '../core/images/images.ts';
import { generateImages, listImageModels } from '../api/images.ts';
import { createCloudflareImages } from '../providers/images/cloudflare.ts';
import { createPollinationsImages } from '../providers/images/pollinations.ts';
import { collectChunks, ToolCallAssembler } from '../core/streaming/sse.ts';
import { hasImplicitThinking } from '../core/streaming/reasoning.ts';
import { ProviderError, toHttpError } from '../core/providers/errors.ts';
import { buildAgentChain, buildAutoChain } from '../core/router/auto-chain.ts';
import { GatewaySettings } from '../core/settings/gateway-settings.ts';
import { AGENT_MODEL, AUTO_MODEL, chainFor, decisionIdOf, isVirtualModel, parseAutoModels, preferredRoute, SmartRouter, VISION_MODEL, type Route } from '../core/router/smart-router.ts';
import { collectImageUrls, stripImages } from '../core/providers/prompt.ts';
import { describeImages, describeMessages, DescriptionCache } from '../core/providers/image-description.ts';
import { conversationKey, SessionAffinity } from '../core/router/session-affinity.ts';
import { loadGatewaySetting, loadModelStats, loadUnavailableModels, replaceUnavailableModels, loadProviderSetting, saveGatewaySetting, saveProviderSetting, openDatabase, recordRequest, saveModelStat, type RequestLog } from '../core/store/database.ts';
import { ProviderSettings } from '../core/providers/settings.ts';
import { gatewayStatus } from '../core/status.ts';
import { Metrics, requestIdFrom } from '../observability/metrics.ts';
import type { Database } from 'bun:sqlite';
import { API_KEY_PROVIDERS, apiKeyProvider, createApiProvider, createNvidiaProvider, defaultAuto, forgetSavedKeys, FREE_API_PROVIDERS, setCustomProviders } from '../providers/catalog.ts';
import { CUSTOM_PROVIDERS_SETTING, customProviderDefinition, readCustomProviders } from '../providers/custom.ts';
import { openCredentialStore, savedApiKey } from '../core/accounts/credential-store.ts';
import { parseKeyList } from '../core/accounts/key-pool.ts';
import { accountsSecretFile, loadAccountsSecret, systemKeyring } from '../core/secrets/accounts-secret.ts';
import { initAccountsSecret, resetAccountsSecret } from '../core/secrets/init.ts';
import { CREDENTIALS_FILE } from '../core/accounts/credential-store.ts';
import { buildOverview } from '../core/accounts/overview.ts';
import { accountStates } from '../core/status.ts';
import { addDeepSeekAccount, loadDeepSeekAccounts, removeDeepSeekAccount } from '../providers/deepseek/accounts.ts';
import { checkDeepSeekToken } from '../providers/deepseek/auth.ts';
import { apiKeyProviders, verifyProviderKey } from '../providers/catalog.ts';
import { validateCustomProvider, type CustomProvider } from '../providers/custom.ts';
import { AGENT_OPTIONS, type AgentOption } from '../core/settings/gateway-settings.ts';
import { agentSetupOptions, installAgentIntegrations, loadAvailableModels } from '../agents/setup.ts';
import { createAdminRoutes, type SecretState } from '../gateway/admin.ts';
import { askPplxDecider, PPLX_DECIDER } from '../core/decisions/pplx.ts';
import { createDeepSeekProvider } from '../providers/deepseek/provider.ts';
import { BrowserHub, type BridgeSocket } from '../browser-bridge/hub.ts';
import { handleMcpPost } from '../browser-bridge/mcp.ts';
import { ensureInstanceKey, instanceProof } from '../gateway/instance.ts';

export const app = new Hono();
const config = loadConfig();
const port = config.UNIFIED_PORT;
const host = config.HOST;
const apiKey = config.GATEWAY_API_KEY;
const trustedOrigins = parseOrigins(config.EXTENSION_ORIGINS);
const trustedPeers = parsePeers(config.TRUSTED_PEERS);
const maxBodyBytes = 25 * 1024 * 1024;

const requestIds = new WeakMap<Request, string>();
const BROWSER_BRIDGE_PATH = '/browser/ws';
const BROWSER_TOOLS_SETTING = 'browser_bridge_tools';

app.use('*', async (c, next) => {
    const requestId = requestIdFrom(c.req.header('x-request-id'));
    requestIds.set(c.req.raw, requestId);
    await next();
    try {
        c.res.headers.set('x-request-id', requestId);
    } catch {
        c.res = new Response(c.res.body, c.res);
        c.res.headers.set('x-request-id', requestId);
    }
});

app.use('*', async (c, next) => {
    if (c.req.path === '/health') return next();
    if (c.req.path === '/v1/gateway/instance' && !c.req.header('origin') && isLocalPeer(c.env, c.req.raw, []) && isLocalRequest(c.req.raw)) return next();
    if (!apiKey && !(isLocalPeer(c.env, c.req.raw, trustedPeers) && isLocalRequest(c.req.raw, trustedOrigins))) {
        return c.json({ error: { message: 'Set GATEWAY_API_KEY to accept requests from other hosts or web pages', type: 'permission_error' } }, 403);
    }
    // Browsers cannot set headers on a WebSocket handshake, so the bridge may pass the key in the query.
    const queryKey = c.req.path === BROWSER_BRIDGE_PATH ? c.req.query('key') : undefined;
    if (tokenMatches(bearerToken(c.req.header('authorization')) ?? c.req.header('x-api-key') ?? queryKey ?? null, apiKey)) return next();
    return c.json({ error: { message: 'Invalid bearer token', type: 'authentication_error' } }, 401);
});

app.use('*', bodyLimit({
    maxSize: maxBodyBytes,
    onError: (c) => c.json({ error: { message: 'Request body too large', type: 'invalid_request_error' } }, 413),
}));

app.on('POST', ['/v1/*', '/api/*'], async (c, next) => {
    if (!isFromWebPage(c.req.raw, trustedOrigins) || isSameOrigin(c.req.raw)) return next();
    return c.json({ error: { message: 'Web pages from other origins cannot call the model API', type: 'permission_error' } }, 403);
});

app.on(['POST', 'PUT', 'PATCH', 'DELETE'], '/v1/gateway/*', async (c, next) => {
    if (!isFromWebPage(c.req.raw, trustedOrigins)) return next();
    return c.json({ error: { message: 'Web pages cannot change gateway settings', type: 'permission_error' } }, 403);
});

const credentialStore = openCredentialStore();

export const registry = new ProviderRegistry()
    .register(createNvidiaProvider({}, credentialStore))
    .register(createDeepSeekProvider({ minIntervalMs: config.WEB_CHAT_MIN_INTERVAL_MS }));

for (const definition of FREE_API_PROVIDERS) registry.register(createApiProvider(definition, {}, credentialStore));

const providerSettings = new ProviderSettings({
    load: provider => loadProviderSetting(db(), provider),
    save: setting => saveProviderSetting(db(), setting),
}, Date.now, defaultAuto);

export const gatewaySettings = new GatewaySettings({
    load: key => loadGatewaySetting(db(), key),
    save: (key, value) => saveGatewaySetting(db(), key, value),
});

const decisions = new DecisionLog(undefined, Date.now());

export const router = new SmartRouter(registry, parseAutoModels(config.AUTO_MODELS), Date.now, {
    onDecision: decision => decisions.add(decision),
    firstChunkTimeoutMs: config.AUTO_FIRST_CHUNK_TIMEOUT_MS,
    webFirstChunkTimeoutMs: config.WEB_FIRST_CHUNK_TIMEOUT_MS,
    hedgeAfterMs: config.AUTO_HEDGE_AFTER_MS,
    autoEnabled: provider => providerSettings.autoEnabled(provider),
    prepareAuto: () => {
        if (chainSettings() !== chainOrder) rebuildAutoChain();
    },
});

let database: Database | undefined;
function db() {
    database ??= openDatabase();
    return database;
}

let affinityStore: SessionAffinity | undefined;
function affinity() {
    try {
        affinityStore ??= new SessionAffinity(db());
        return affinityStore;
    } catch (error) {
        console.error('Session affinity unavailable:', errorText(error));
        return undefined;
    }
}

function promptLength(messages: Array<Record<string, any>>) {
    return messages.reduce((total, message) => total + (typeof message?.content === 'string' ? message.content.length : JSON.stringify(message?.content ?? '').length), 0);
}

function handlesLongPrompts(model: string) {
    return registry.resolve(model)?.capabilities(model).longPrompts === true && registry.availability.isAvailable(model);
}

function errorText(error: unknown) {
    return (error instanceof Error ? error.message : String(error)).slice(0, 500);
}

const metrics = new Metrics();

function logRequest(entry: RequestLog) {
    metrics.record(entry);
    try {
        recordRequest(db(), entry);
    } catch (error) {
        console.error('Failed to record request log:', error instanceof Error ? error.message : error);
    }
}

const imageDescriptions = new DescriptionCache();

function seesImages(model: string) {
    return registry.resolve(model)?.capabilities(model).vision === true;
}

async function describeImage(image: string, request: string) {
    if (!router.autoChain(VISION_MODEL).length) throw new ProviderError('No vision model is available', 'unavailable');
    const startedAt = Date.now();
    const opened = await router.open(VISION_MODEL, route => ({ model: route.model, messages: describeMessages(image, request) }), undefined, { purpose: 'describe-image' }, true)
        .catch(error => {
            logRequest({ provider: 'none', model: VISION_MODEL, status: 'error', latencyMs: Date.now() - startedAt, error: errorText(error), decisionId: decisionIdOf(error) });
            throw error;
        });
    const { provider, model } = opened.route;
    const finish = (error?: unknown) => logRequest({
        provider: provider.id,
        model,
        status: error === undefined ? 'success' : 'error',
        latencyMs: Date.now() - startedAt,
        ...(error === undefined ? {} : { error: errorText(error) }),
        decisionId: opened.decisionId,
    });
    try {
        const { content } = await collectChunks(opened.chunks);
        finish();
        return content;
    } catch (error) {
        finish(error);
        throw error;
    }
}

let allModels: ModelEntry[] = [];

const customBaseUrls = new Map<string, string>();

function syncCustomProviders() {
    let definitions;
    try {
        definitions = readCustomProviders(loadGatewaySetting(db(), CUSTOM_PROVIDERS_SETTING)).map(customProviderDefinition);
    } catch (error) {
        console.error('Custom providers unavailable:', errorText(error));
        return;
    }
    setCustomProviders(definitions);
    for (const [id, baseUrl] of customBaseUrls) {
        if (definitions.some(definition => definition.id === id && definition.baseUrl === baseUrl)) continue;
        registry.unregister(id);
        customBaseUrls.delete(id);
    }
    for (const definition of definitions) {
        if (customBaseUrls.has(definition.id) || registry.list().some(provider => provider.id === definition.id)) continue;
        registry.register(createApiProvider(definition, {}, credentialStore));
        customBaseUrls.set(definition.id, definition.baseUrl);
    }
}

async function refreshModelLists() {
    allModels = [{ id: AUTO_MODEL, ownedBy: 'gateway' }, ...await registry.listModels()];
    rebuildAutoChain();
}

let chainOrder: string | undefined;

function chainSettings() {
    return JSON.stringify([gatewaySettings.webOrder(), gatewaySettings.webModels()]);
}

function rebuildAutoChain() {
    const webOrder = gatewaySettings.webOrder();
    const webModels = gatewaySettings.webModels();
    chainOrder = chainSettings();
    const isAvailable = (model: string) => registry.availability.isAvailable(model);
    const candidates = allModels.flatMap(entry => {
        const provider = registry.resolve(entry.id);
        if (!provider) return [];
        const capabilities = provider.capabilities(entry.id);
        return [{ id: entry.id, provider: provider.id, fallback: provider.fallback ?? false, vision: capabilities.vision, nativeTools: capabilities.nativeTools }];
    });
    if (!config.AUTO_MODELS) router.setAutoModels(buildAutoChain(candidates, registry.stats, isAvailable, webOrder, webModels));
    router.setChain(VISION_MODEL, buildAutoChain(candidates.filter(candidate => candidate.vision), registry.stats, isAvailable, webOrder, webModels));
    router.setChain(AGENT_MODEL, buildAgentChain(candidates, registry.stats, router.autoChain(), isAvailable));
}

function loadModelStatistics() {
    try {
        registry.stats.load(loadModelStats(db()));
        registry.availability.load(loadUnavailableModels(db()));
    } catch (error) {
        console.error('Model statistics unavailable:', errorText(error));
    }
}

registry.availability.onChange(() => {
    try {
        replaceUnavailableModels(db(), registry.availability.list());
    } catch (error) {
        console.error('Failed to save unavailable models:', errorText(error));
    }
    rebuildAutoChain();
});
registry.stats.onChange(stat => {
    try {
        saveModelStat(db(), stat);
    } catch (error) {
        console.error('Failed to save model statistics:', errorText(error));
    }
    rebuildAutoChain();
});

function visibleModels() {
    return allModels.filter(entry => registry.availability.isAvailable(entry.id));
}

function modelList() {
    return visibleModels().map(({ id, ownedBy }) => ({
        id,
        object: 'model',
        created: 0,
        owned_by: ownedBy,
        architecture: { input_modalities: isVirtualModel(id) || seesImages(id) ? ['text', 'image'] : ['text'] },
    }));
}

const AVAILABILITY_CHECK_MS = 30_000;
const MODEL_CHECK_TIMEOUT_MS = 30_000;

function providerAvailability() {
    return registry.list().map(provider => `${provider.id}:${provider.health().available}`).join(',');
}

function scheduleModelRefresh() {
    const refresh = () => refreshModelLists().catch(error => console.error('Model list refresh failed:', errorText(error)));
    let availability = providerAvailability();
    setInterval(() => {
        const next = providerAvailability();
        if (next === availability) return;
        availability = next;
        refresh();
    }, AVAILABILITY_CHECK_MS).unref();
    if (config.MODEL_REFRESH_MINUTES) setInterval(refresh, config.MODEL_REFRESH_MINUTES * 60_000).unref();
}

const EMPTY_REPLY_NUDGE = {
    role: 'user',
    content: 'Your last reply was empty. Continue the task now: call the next tool you need, or give the final answer.',
};

const TOOL_FORMAT_NUDGE = {
    role: 'user',
    content: 'Your last tool call did not reach the tools. The tools listed in the instructions are available to you: call the one you need by writing the JSON {"tool_calls":[{"name":"<tool name>","arguments":{...}}]} exactly as described, without <tool_call> tags.',
};

function nudgeFor(content: string, tools: Array<Record<string, any>> | null, reasoning = '') {
    if (isBrokenToolCall(content, tools)) return TOOL_FORMAT_NUDGE;
    if (describesShellCommand(content, tools) || (!content.trim() && describesShellCommand(reasoning, tools))) return TOOL_FORMAT_NUDGE;
    if (needsNudge(content) || announcesAction(content, tools)) return EMPTY_REPLY_NUDGE;
    return undefined;
}

function needsNudge(content: string) {
    return !content.trim() || isEmptyToolCallResponse(content);
}

const ANNOUNCEMENT = /^(?:i'?ll|i will|i'm going to|let me|let's|first,? i|now i|next,? i|\u0441\u043d\u0430\u0447\u0430\u043b\u0430|\u0441\u0435\u0439\u0447\u0430\u0441|\u0434\u0430\u0432\u0430\u0439|\u043d\u0430\u0447\u043d\u0443)(?=[\s,.:!]|$)/iu;

function announcesAction(content: string, tools: Array<Record<string, any>> | null) {
    const text = content.trim();
    if (!text || /let me know/i.test(text.slice(-200)) || parseToolCallJson(text, tools)) return false;
    if (text.length < 400 && ANNOUNCEMENT.test(text)) return true;
    const last = text.split(/\n+|(?<=[.!?])\s+/).map(sentence => sentence.trim()).filter(Boolean).at(-1) ?? '';
    return ANNOUNCEMENT.test(last) && (last.endsWith(':') || /\b(?:write|read|edit|create|run|check|inspect|fix|implement|test)\b/i.test(last));
}

function buildToolCallResponse(toolCalls: Array<Record<string, any>>) {
    return toolCalls.map(({ index: _index, ...call }) => call);
}

function processToolCalls(
    content: string,
    captureToolCalls: boolean,
    combinedTools: Array<Record<string, any>> | null,
    nativeCalls: ToolCall[] = []
) {
    if (nativeCalls.length) return withRtk(content, nativeCalls.map((call, index) => ({ ...call, index })), null);
    content = stripLeadingCallTail(stripEmptyFences(content));
    if (captureToolCalls && hasFabricatedTranscript(content)) {
        const transcriptCalls = parseToolCallJson(content, combinedTools);
        content = stripFabricatedTranscript(content);
        if (transcriptCalls?.length) return withRtk(content, transcriptCalls, null);
    }
    const recoveredShell = captureToolCalls ? recoverBrokenBashToolCall(content) : null;
    const conversationalText = recoveredShell
        ? conversationalShellText(recoveredShell.name, recoveredShell.arguments)
        : null;
    if (conversationalText) content = conversationalText;
    const toolCalls = captureToolCalls && !conversationalText ? parseToolCallJson(content, combinedTools) : null;
    return withRtk(content, toolCalls, conversationalText);
}

function withRtk(content: string, toolCalls: Array<Record<string, any>> | null, conversationalText: string | null) {
    let rtkChanges: RtkRewrite[] = [];
    if (toolCalls?.length && gatewaySettings.agentOption('rtk')) {
        const rewrite = rtkRewriter();
        if (rewrite) ({ toolCalls, changes: rtkChanges } = rewriteShellCalls(toolCalls, rewrite));
    }
    return { content, toolCalls, conversationalText, rtkChanges };
}

function streamChunk(
    id: string,
    created: number,
    model: string,
    delta: Record<string, unknown>,
    finishReason: string | null = null
) {
    return `data: ${JSON.stringify({
        id,
        object: 'chat.completion.chunk',
        created,
        model,
        choices: [{ index: 0, delta, finish_reason: finishReason }]
    })}\n\n`;
}

const TOOL_BLOCK_PATTERNS = [
    /^[ \t]*\[[\w.-]+(?:\(|\s+\w+=)/m,
    /\{\s*"(?:tool_calls|tool_call|function_call|name|tool|function)"\s*:/,
    /<[\uff5c|]+\s*DSML/,
    /<function=/i,
    /<(?:bash|terminal|read|ls|find|grep)>/i,
    /\[\u8c03\u7528/,
    /^[ \t]*Tool call:/m,
    /^[ \t]*(?:<\/?(?:b|strong|em|i)>|\*\*|__)*[ \t]*(?:(?:Assistant )?tool calls:|Tool result \()/im,
    /```(?:bash|sh|shell|zsh)/i,
    /Tool [\w.:-]+ does not exist/,
    /<tool_call>|<\|tool_call/,
    /```(?:json)?[ \t]*\r?\n?[ \t]*(?:\{\s*"(?:tool_calls|tool_call|function_call|name|tool|function)"|\[\s*\{\s*"name")/,
    /(?:^|>)[ \t]*functions\.[\w-]+:\d+/m,
    /^[ \t]*Action:[ \t]*[\w.-]+[ \t]*\n[ \t]*Action Input:/m
];

const TOOL_BLOCK_PREFIXES = [
    '{"tool_calls"', '{"tool_call"', '{"function_call"', '{"name"', '{"tool"', '{"function"',
    '<|DSML', '<||DSML', '<\uff5cDSML', '<\uff5c\uff5cDSML',
    '<function=', '<bash>', '<terminal>', '<read>', '<ls>', '<find>', '<grep>',
    '[\u8c03\u7528', 'Tool call:', '```bash', '```sh', '```shell', '```zsh',
    '<tool_call>', '<|tool_call', '```json'
];

const TRANSCRIPT_PREFIXES = ['Assistant tool calls:', 'Tool calls:', '<b>Tool calls:', '<strong>Tool calls:', '**Tool calls:', 'Tool result (', 'Action:', 'functions.'];

function toolBlockHoldLength(text: string) {
    const trimmed = text.replace(/\s+$/, '');
    const trailing = text.length - trimmed.length;
    const pythonic = /(?:^|\n)[ \t]*\[[\w.-]*(?:\s+[\w-]*)?$/.exec(trimmed);
    let hold = pythonic ? pythonic[0].length + trailing : 0;
    for (const prefix of TOOL_BLOCK_PREFIXES) {
        const max = Math.min(prefix.length, trimmed.length);
        for (let length = max; length > hold - trailing; length--) {
            if (trimmed.endsWith(prefix.slice(0, length))) {
                hold = length + trailing;
                break;
            }
        }
    }
    for (const prefix of TRANSCRIPT_PREFIXES) {
        for (let length = Math.min(prefix.length, trimmed.length); length >= 2 && length > hold - trailing; length--) {
            const start = trimmed.length - length;
            if (trimmed.endsWith(prefix.slice(0, length)) && /(?:^|\n)[ \t]*$/.test(trimmed.slice(0, start))) {
                hold = length + trailing;
                break;
            }
        }
    }
    return hold;
}

function toolBlockIndex(text: string) {
    let earliest = -1;
    for (const pattern of TOOL_BLOCK_PATTERNS) {
        const match = pattern.exec(text);
        if (match?.index !== undefined && (earliest < 0 || match.index < earliest)) earliest = match.index;
    }
    return earliest;
}

function safeStreamLength(text: string) {
    if (/^\s*[,}\]]/.test(text)) return 0;
    let boundary = text.length - toolBlockHoldLength(text);
    const openFence = /(?:^|\n)[ \t]*```(?:json)?[ \t]*\r?\n?[ \t]*$/.exec(text.slice(0, boundary));
    if (openFence) boundary = openFence.index + (openFence[0].startsWith('\n') ? 1 : 0);
    const block = toolBlockIndex(text);
    return block >= 0 ? Math.min(boundary, block) : boundary;
}

function handleProviderStream(
    id: string,
    created: number,
    model: string,
    captureToolCalls: boolean,
    combinedTools: Array<Record<string, any>> | null,
    messages: Array<Record<string, any>>,
    first: ProviderStream,
    retry: (nudge: ChatMessage) => Promise<ProviderStream>,
    extraHeaders: Record<string, string> = {},
    onFinish: (error?: unknown) => void = () => {}
) {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
        async start(controller) {
            try {
                await writeStream(controller);
            } catch (error) {
                onFinish(error);
                const { message, type } = toHttpError(error);
                controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: { message, type } })}\n\n`));
                controller.enqueue(encoder.encode('data: [DONE]\n\n'));
                controller.close();
            }
        }
    });

    async function writeStream(controller: ReadableStreamDefaultController) {
        const send = (delta: Record<string, unknown>, finishReason: string | null = null) =>
            controller.enqueue(encoder.encode(streamChunk(id, created, model, delta, finishReason)));
        send({ role: 'assistant' });

        let content = '';
        let reasoning = '';
        let sentContent = 0;
        const assembler = new ToolCallAssembler();
        for await (const chunk of first.chunks) {
            if (chunk.type === 'tool_call') {
                assembler.add(chunk);
                continue;
            }
            if (chunk.type === 'content') content += chunk.text;
            else reasoning += chunk.text;
            if (!captureToolCalls) {
                send(chunk.type === 'content' ? { content: chunk.text } : { reasoning_content: chunk.text });
                continue;
            }
            const safe = safeStreamLength(content);
            if (safe > sentContent) {
                send({ content: content.slice(sentContent, safe) });
                sentContent = safe;
            }
            // Coding clients need actions and results, not private reasoning.
        }
        let nativeCalls = assembler.result();

        const nudge = captureToolCalls && !nativeCalls.length ? nudgeFor(content, combinedTools, reasoning) : undefined;
        if (nudge) {
            ({ content, reasoning, toolCalls: nativeCalls } = await collectChunks((await retry(nudge)).chunks));
            sentContent = 0;
        }
        if (captureToolCalls) content = stripRejectedToolCalls(content);

        const processed = processToolCalls(content, captureToolCalls, combinedTools, nativeCalls);
        const { toolCalls, conversationalText } = processed;
        content = conversationalText || processed.content;

        if (toolCalls?.length) {
            for (const call of toolCalls) {
                send({ tool_calls: [{ index: call.index, id: call.id, type: call.type, function: call.function }] });
            }
            send({}, 'tool_calls');
        } else {
            if (captureToolCalls && content) {
                const tail = conversationalText || content.slice(sentContent);
                if (tail) send({ content: tail });
            }
            send({}, 'stop');
        }
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        controller.close();
        onFinish();
    }

    return new Response(stream, {
        headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'Connection': 'keep-alive', ...extraHeaders }
    });
}

app.post('/v1/gateway/providers/:id/check', async (c) => {
    const provider = registry.list().find(entry => entry.id === c.req.param('id'));
    if (!provider) return c.json({ error: { message: 'Unknown provider', type: 'invalid_request_error' } }, 404);
    forgetSavedKeys();
    const health = provider.health();
    if (!health.available) return c.json({ error: { message: health.reason ?? 'Provider is not available', type: 'provider_unavailable' } }, 409);
    const models = await provider.listModels();
    const report = await checkProviderModels(provider, models, registry, { timeoutMs: MODEL_CHECK_TIMEOUT_MS });
    await refreshModelLists();
    return c.json(report);
});

let checkingAllModels = false;

// Checks every model at once and hides those that do not answer; streams one JSON line per model.
app.post('/v1/gateway/models/check', async (c) => {
    if (checkingAllModels) return c.json({ error: { message: 'A model check is already running', type: 'conflict' } }, 409);
    const body = await c.req.json().catch(() => ({})) as { providers?: unknown; timeoutSeconds?: unknown; concurrency?: unknown; includeWeb?: unknown };
    const providers = Array.isArray(body.providers) ? body.providers.filter((id): id is string => typeof id === 'string') : undefined;
    const timeoutSeconds = typeof body.timeoutSeconds === 'number' && body.timeoutSeconds > 0 ? Math.min(body.timeoutSeconds, 120) : 20;
    const concurrency = typeof body.concurrency === 'number' && body.concurrency >= 1 ? Math.min(Math.floor(body.concurrency), 32) : 8;
    checkingAllModels = true;
    forgetSavedKeys();
    const encoder = new TextEncoder();
    const startedAt = Date.now();
    const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
            const line = (value: unknown) => {
                try {
                    controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
                } catch {
                    // The client went away; the check still finishes and saves what it learned.
                }
            };
            try {
                const reports = await checkAllModels(registry.list(), registry, {
                    timeoutMs: timeoutSeconds * 1000,
                    concurrency,
                    includeWeb: body.includeWeb === true,
                    providers,
                    onResult: (provider, result) => line({ type: 'result', provider, ...result }),
                });
                await refreshModelLists();
                for (const report of reports) {
                    if (report.skipped || report.stopped) line({ type: 'provider', provider: report.provider, skipped: report.skipped, stopped: report.stopped });
                }
                const results = reports.flatMap(report => report.results);
                line({
                    type: 'done',
                    checked: results.length,
                    working: results.filter(result => result.ok).length,
                    hidden: results.filter(result => result.hidden).length,
                    visibleModels: visibleModels().length - 1,
                    durationMs: Date.now() - startedAt,
                });
            } catch (error) {
                line({ type: 'error', message: errorText(error) });
            } finally {
                checkingAllModels = false;
                try {
                    controller.close();
                } catch {}
            }
        },
    });
    return new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-cache' } });
});

app.post('/v1/gateway/refresh', async (c) => {
    syncCustomProviders();
    forgetSavedKeys();
    await refreshModelLists();
    return c.json({
        models: allModels.length - 1,
        providers: registry.list().map(provider => ({ id: provider.id, ...provider.health() })),
    });
});

app.get('/v1/gateway/status', (c) => c.json({
    ...gatewayStatus(registry, db()),
    autoModels: router.autoChain(),
    visionModels: router.autoChain(VISION_MODEL),
    agentModels: router.autoChain(AGENT_MODEL),
    webOrder: gatewaySettings.webOrder(),
    webModels: gatewaySettings.webModels(),
    modelStats: registry.stats.list(),
    models: allModels.flatMap(entry => {
        const provider = registry.resolve(entry.id);
        return provider ? [{ id: entry.id, provider: provider.id }] : [];
    }),
}));

app.get('/metrics', (c) => {
    let accounts: Array<{ provider: string; status: string }> = [];
    try {
        accounts = gatewayStatus(registry, db()).accounts;
    } catch (error) {
        console.error('Metrics could not read account states:', errorText(error));
    }
    const providers = registry.list().map(provider => ({ id: provider.id, available: provider.health().available }));
    const unavailableModels = registry.availability.list();
    return c.text(metrics.render({ providers, accounts, unavailableModels }), 200, { 'Content-Type': 'text/plain; version=0.0.4; charset=utf-8' });
});

const browserHub = new BrowserHub({
    load: () => {
        try {
            return loadGatewaySetting(db(), BROWSER_TOOLS_SETTING);
        } catch {
            return undefined;
        }
    },
    save: (value) => {
        try {
            saveGatewaySetting(db(), BROWSER_TOOLS_SETTING, value);
        } catch (error) {
            console.error('Browser tools not saved:', errorText(error));
        }
    },
});

app.get(BROWSER_BRIDGE_PATH, async (c, next) => {
    if (isExtensionOrigin(c.req.header('origin') ?? null, trustedOrigins)) return next();
    return c.json({ error: { message: 'Only the Switchyard browser extension can connect to the bridge', type: 'permission_error' } }, 403);
}, upgradeWebSocket(() => {
    let socket: BridgeSocket | undefined;
    return {
        onOpen(_event, ws) {
            socket = { send: data => ws.send(data), close: (code, reason) => ws.close(code, reason) };
        },
        onMessage(event) {
            if (socket && typeof event.data === 'string') browserHub.message(socket, event.data);
        },
        onClose() {
            if (socket) browserHub.close(socket);
        },
    };
}));

app.get('/v1/gateway/browser', c => c.json(browserHub.status()));

app.get('/v1/gateway/instance', (c) => {
    const proof = instanceProof(ensureInstanceKey(), c.req.query('challenge') ?? '');
    if (!proof) return c.json({ error: { message: 'challenge must be 64 hex characters', type: 'invalid_request_error' } }, 400);
    return c.json({ proof });
});

let secretState: SecretState = 'missing';

async function openAccountsSecret() {
    const options = { secretFile: accountsSecretFile(), envFile: '.env', env: {}, keyring: systemKeyring, credentialsFile: CREDENTIALS_FILE };
    secretState = await loadAccountsSecret();
    if (secretState === 'missing') {
        await initAccountsSecret(options);
        secretState = await loadAccountsSecret();
    }
}

function customProviders() {
    return readCustomProviders(loadGatewaySetting(db(), CUSTOM_PROVIDERS_SETTING));
}

function saveCustomProviders(providers: CustomProvider[]) {
    saveGatewaySetting(db(), CUSTOM_PROVIDERS_SETTING, JSON.stringify(providers));
}

app.route('/v1/gateway', createAdminRoutes({
    store: credentialStore,
    isApiKeyProvider: provider => Boolean(apiKeyProvider(provider)),
    accountLabel: provider => apiKeyProvider(provider)?.account?.label,
    verifyApiKey: (provider, apiKey) => verifyProviderKey(apiKeyProvider(provider)!, apiKey),
    deepseek: {
        add: async token => {
            const rejected = await checkDeepSeekToken(token);
            if (rejected) throw new Error(`DeepSeek did not accept this token: ${rejected}`);
            const id = loadDeepSeekAccounts().find(account => account.token === token)?.id ?? `deepseek_${Date.now()}`;
            addDeepSeekAccount({ id, token, cookies: [], invalid: false, resetAt: null });
            return id;
        },
        list: () => loadDeepSeekAccounts().map(({ id }) => ({ id })),
        remove: removeDeepSeekAccount,
    },
    overview: () => buildOverview({
        env: process.env,
        credentials: () => credentialStore.list(),
        deepseekAccounts: loadDeepSeekAccounts,
        accountStates: () => accountStates(db()),
        apiKeyProviders: apiKeyProviders(),
        autoEnabled: provider => providerSettings.autoEnabled(provider),
    }),
    secret: {
        state: () => secretState,
        reset: async () => {
            await resetAccountsSecret({ secretFile: accountsSecretFile(), envFile: '.env', env: {}, keyring: systemKeyring, credentialsFile: CREDENTIALS_FILE });
            secretState = await loadAccountsSecret();
            return secretState;
        },
    },
    providerAuto: (provider, on) => {
        if (provider !== 'deepseek' && !apiKeyProvider(provider)) throw new Error(`Unknown provider: ${provider}`);
        return providerSettings.setAuto(provider, on).auto;
    },
    customProviders: {
        list: customProviders,
        add: input => {
            const reserved = new Set(['deepseek', 'auto', 'vision', 'agent']);
            const added = validateCustomProvider(input, id => reserved.has(id) || Boolean(apiKeyProvider(id)));
            saveCustomProviders([...customProviders(), added]);
            return added;
        },
        remove: id => {
            const providers = customProviders();
            if (!providers.some(provider => provider.id === id)) return false;
            for (const entry of credentialStore.list().filter(entry => entry.provider === id)) credentialStore.remove(entry.id);
            saveCustomProviders(providers.filter(provider => provider.id !== id));
            return true;
        },
    },
    autoSettings: change => {
        if (change.order) gatewaySettings.setWebOrder(change.order.join(','));
        if (change.model) gatewaySettings.setWebModel(change.model.chat, change.model.model);
        for (const [name, on] of Object.entries(change.agents ?? {})) gatewaySettings.setAgentOption(name, on ? 'on' : 'off');
        return {
            order: gatewaySettings.webOrder(),
            models: gatewaySettings.webModels(),
            agents: Object.fromEntries(Object.keys(AGENT_OPTIONS).map(name => [name, gatewaySettings.agentOption(name as AgentOption)])),
        };
    },
    installAgents: async input => {
        const agents = Array.isArray(input.agents) ? input.agents.filter((agent): agent is string => typeof agent === 'string') : undefined;
        const options = agentSetupOptions({ agents, browserTools: input.browserTools === true, apiKey: apiKey || undefined, baseUrl: `http://127.0.0.1:${config.UNIFIED_PORT}/v1` });
        const available = await loadAvailableModels(options.baseUrl, options.apiKey);
        return installAgentIntegrations(options, available.ids, available.images);
    },
    trusted: c => Boolean(apiKey) || isLocalPeer(c.env, c.req.raw, trustedPeers),
    changed: async () => {
        syncCustomProviders();
        forgetSavedKeys();
        await refreshModelLists();
    },
}));

app.post('/mcp', async (c) => {
    if (isFromWebPage(c.req.raw, trustedOrigins)) {
        return c.json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Web pages cannot use the browser tools' } }, 403);
    }
    if (!isJsonRequest(c.req.raw)) {
        return c.json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Content-Type must be application/json' } }, 415);
    }
    let body: unknown;
    try {
        body = await c.req.json();
    } catch {
        return c.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400);
    }
    return handleMcpPost(body, browserHub, process.env.npm_package_version ?? '0.0.0');
});

app.on(['GET', 'DELETE'], '/mcp', c => c.body(null, 405, { allow: 'POST' }));

app.get('/health', (c) => {
    return c.json({ status: 'ok', service: 'unified', pid: process.pid });
});

app.get('/api/models', (c) => {
    return c.json({
        object: 'list',
        data: modelList()
    });
});

app.get('/api/v1/models', (c) => {
    return c.json({
        object: 'list',
        data: modelList()
    });
});

app.post('/api/chat/completions', async (c) => {
    let body: Record<string, any>;
    try {
        body = await c.req.json();
    } catch {
        return c.json({ error: { message: 'Invalid JSON body', type: 'invalid_request_error' } }, 400);
    }
    try {
        let { messages } = body || {};
        const { model = 'deepseek-default', stream = false, tools, functions } = body || {};
        if (!Array.isArray(messages) || messages.length === 0) {
            return c.json({ error: { message: 'messages must be a non-empty array' } }, 400);
        }

        if (!router.knows(model)) {
            return c.json({ error: { message: `Unknown model: ${model}. Available: ${visibleModels().map(entry => entry.id).join(', ')}` } }, 400);
        }

        const { messages: restoredMessages } = restoreShellCalls(messages);
        messages = restoredMessages;
        let imageStats: { described: number; omitted: number } | undefined;
        if (!isVirtualModel(model) && !seesImages(model) && collectImageUrls(messages).length > 0) {
            const { messages: described, ...stats } = await describeImages(messages, describeImage, imageDescriptions);
            messages = described;
            imageStats = stats;
        }
        const conversationId =body.conversation_id || body.chat_id || c.req.header('x-conversation-id') || undefined;
        const combinedTools = tools || (Array.isArray(functions)
            ? functions.map((fn: Record<string, unknown>) => ({ type: 'function', function: fn }))
            : null);
        let promptTools = combinedTools;
        let toolDetails: Record<string, unknown> | undefined;
        if (Array.isArray(combinedTools) && combinedTools.length > TOOL_SELECTION_THRESHOLD && gatewaySettings.agentOption('tools')) {
            try {
                const selection = await toolSelector.select(combinedTools, messages);
                promptTools = selection.tools;
                if (selection.dropped.length) toolDetails = { before: selection.before, after: selection.after, dropped: selection.dropped, ...(selection.cached ? { cached: true } : {}) };
            } catch (error) {
                toolDetails = { error: errorText(error) };
            }
        }
        const toolPrompt = toolsToPrompt(promptTools);
        const compaction = gatewaySettings.agentOption('compact') ? compactToolResults(messages) : undefined;
        const agentMessages = compaction?.messages ?? messages;
        const upstreamMessages = toolPrompt
            ? [{ role: 'system', content: toolPrompt }, ...agentMessages]
            : agentMessages;
        const details = compaction?.stats.results || toolDetails || imageStats
            ? { ...(compaction?.stats.results ? { compaction: compaction.stats } : {}), ...(toolDetails ? { tools: toolDetails } : {}), ...(imageStats ? { images: imageStats } : {}) }
            : undefined;
        const id = `chatcmpl-${crypto.randomUUID().replaceAll('-', '').slice(0, 24)}`;
        const created = Math.floor(Date.now() / 1000);
        const captureToolCalls = Array.isArray(combinedTools) && combinedTools.length > 0;
        const nativeMessages = captureToolCalls ? [{ role: 'system', content: AGENT_BEHAVIOR }, ...agentMessages] : agentMessages;

        const startedAt = Date.now();
        const routeModel = chainFor(model, { images: collectImageUrls(messages).length > 0, tools: captureToolCalls }, chain => router.autoChain(chain).length > 0);
        const sessionKey = isVirtualModel(routeModel) ? conversationId ?? conversationKey(messages) : undefined;
        const sessions = sessionKey ? affinity() : undefined;
        const pinned = sessionKey ? sessions?.get(sessionKey, routeModel) : undefined;
        const promptChars = promptLength(upstreamMessages);
        const preferred = isVirtualModel(routeModel)
            ? preferredRoute(router.autoChain(routeModel), promptChars, config.LONG_PROMPT_CHARS, handlesLongPrompts, pinned?.model)
            : { model: pinned?.model };
        const preferredModel = preferred.model;
        const routeDetails = preferred.long ? { ...details, longPrompt: { chars: promptChars, preferred: preferredModel } } : details;
        const requestFor = (route: Route, nudge?: ChatMessage): ChatRequest => {
            const capabilities = route.provider.capabilities(route.model);
            const native = captureToolCalls && capabilities.nativeTools;
            const sent = native ? nativeMessages : upstreamMessages;
            const base = routeModel === VISION_MODEL && !capabilities.vision ? stripImages(sent, false) : sent;
            return {
                model: route.model,
                messages: nudge ? [...base, nudge] : base,
                conversationId,
                ...(native ? { tools: promptTools as ChatMessage[] } : {}),
            };
        };
        const first = await router.open(routeModel, route => requestFor(route), preferredModel, routeDetails)
            .catch(error => {
                logRequest({ provider: registry.resolve(model)?.id ?? 'none', model, status: 'error', latencyMs: Date.now() - startedAt, error: errorText(error), decisionId: decisionIdOf(error) });
                throw error;
            });
        const { provider, model: routedModel } = first.route;
        if (sessionKey) sessions?.set(sessionKey, routeModel, { provider: provider.id, model: routedModel });
        const finish = (error?: unknown) => logRequest({
            provider: provider.id,
            model: routedModel,
            status: error === undefined ? 'success' : 'error',
            latencyMs: Date.now() - startedAt,
            ...(error === undefined ? {} : { error: errorText(error) }),
            decisionId: first.decisionId,
        });
        const open = (nudge?: ChatMessage) => provider.stream(requestFor(first.route, nudge));
        const routeHeaders: Record<string, string> = {
            'x-gateway-route': `${provider.id}/${routedModel}`,
            ...(compaction?.stats.results ? { 'x-gateway-compacted': `${compaction.stats.charsBefore}->${compaction.stats.charsAfter}` } : {}),
            ...(toolDetails?.dropped ? { 'x-gateway-tools': `${toolDetails.before}->${toolDetails.after}` } : {}),
            ...(imageStats ? { 'x-gateway-images': `described=${imageStats.described},omitted=${imageStats.omitted}` } : {}),
        };

        if (stream) {
            return handleProviderStream(id, created, routedModel, captureToolCalls, combinedTools, messages, first, nudge => open(nudge), routeHeaders, finish);
        }

        let content: string;
        let reasoning: string;
        let responseFields = first.responseFields;
        let nativeCalls: ToolCall[] = [];
        try {
            ({ content, reasoning, toolCalls: nativeCalls } = await collectChunks(first.chunks));
            const nudge = captureToolCalls && !nativeCalls.length ? nudgeFor(content, combinedTools, reasoning) : undefined;
            if (nudge) {
                const retried = await open(nudge);
                ({ content, reasoning, toolCalls: nativeCalls } = await collectChunks(retried.chunks));
                responseFields = retried.responseFields;
            }
            if (captureToolCalls) content = stripRejectedToolCalls(content);
        } catch (error) {
            finish(error);
            throw error;
        }
        finish();
        const { content: replyText, toolCalls, conversationalText, rtkChanges } = processToolCalls(content, captureToolCalls, combinedTools, nativeCalls);
        for (const [name, value] of Object.entries(routeHeaders)) c.header(name, value);
        if (rtkChanges.length) c.header('x-gateway-rtk', String(rtkChanges.length));
        return c.json({
            id, object: 'chat.completion', created, model: routedModel,
            choices: [{
                index: 0,
                message: toolCalls?.length
                    ? { role: 'assistant', content: null, tool_calls: buildToolCallResponse(toolCalls) }
                    : { role: 'assistant', content: conversationalText || replyText, ...(!captureToolCalls && reasoning ? { reasoning_content: reasoning } : {}) },
                finish_reason: toolCalls?.length ? 'tool_calls' : 'stop'
            }],
            usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
            ...responseFields
        });
    } catch (error) {
        const { status, type, message, retryAfterSeconds } = toHttpError(error);
        if (retryAfterSeconds !== undefined) c.header('Retry-After', String(retryAfterSeconds));
        return c.json({ error: { message, type } }, status);
    }
});

app.post('/api/v1/chat/completions', async (c) => {
    return app.fetch(new Request(c.req.url.replace('/v1', ''), {
        method: 'POST',
        headers: c.req.raw.headers,
        body: c.req.raw.body
    }));
});

const imageProviders: ImageProvider[] = [
    createCloudflareImages(apiKeyProvider('cloudflare')!, () => parseKeyList(process.env.CLOUDFLARE_API_KEY)[0] ?? savedApiKey(credentialStore, 'cloudflare')),
    createPollinationsImages(),
];

const DECISION_CANDIDATES = 3;

function decisionModels(requested?: string) {
    if (requested && !isVirtualModel(requested) && registry.resolve(requested)) return [requested];
    const api = visibleModels().map(entry => entry.id).filter(id => {
        const provider = registry.resolve(id);
        return Boolean(provider?.fallback && provider.health().available);
    });
    const thinks = (model: string) => hasImplicitThinking(model) || registry.resolve(model)?.capabilities(model).reasoning;
    return rankModels(api, registry.stats)
        .sort((a, b) => Number(Boolean(thinks(a))) - Number(Boolean(thinks(b))))
        .slice(0, DECISION_CANDIDATES);
}

const decisionCompletion = new DecisionCompletion(async (model, messages, signal, maxTokens) => {
    const provider = registry.resolve(model);
    if (!provider) throw new ProviderError(`No provider for decision model ${model}`, 'unavailable', 503);
    return provider.stream({ model, messages, maxTokens, temperature: 0.1 }, { signal });
});

function completeDecision(messages: ChatMessage[], read: (text: string) => Record<string, DecisionAnswer>, requested?: string) {
    const models = decisionModels(requested);
    const budget = decisionBudget(models, model => hasImplicitThinking(model) || Boolean(registry.resolve(model)?.capabilities(model).reasoning));
    return decisionCompletion.complete(models, messages, read, budget);
}

const deciderKey = () => process.env.NVIDIA_API_KEY?.split(',')[0]?.trim() || credentialStore.list('nvidia')[0]?.token;

async function decideFirstWithPplx(request: DecisionRequest) {
    if (!request.model || request.model === PPLX_DECIDER) {
        try {
            return { model: PPLX_DECIDER, answers: await askPplxDecider(request, { key: deciderKey }) };
        } catch (error) {
            console.warn('Perplexity Decider unavailable, using a chat model:', errorText(error));
        }
    }
    return decide(request, (messages, read) => completeDecision(messages, read, request.model === PPLX_DECIDER ? undefined : request.model));
}

const toolSelector = new ToolSelector((request, questions) =>
    decideFirstWithPplx({ state: { request: request.slice(0, 4_000) }, questions }).then(result => result.answers));

async function handleDecision(c: Context) {
    let request: DecisionRequest;
    try {
        request = readDecisionRequest(await c.req.json());
    } catch (error) {
        const { status, type, message } = toHttpError(error instanceof SyntaxError ? new ProviderError('Invalid JSON body', 'invalid_request', 400) : error);
        return c.json({ error: { message, type } }, status as ContentfulStatusCode);
    }
    try {
        const { model, answers } = await decideFirstWithPplx(request);
        return c.json({ id: `decision-${crypto.randomUUID()}`, object: 'decision', model, answers });
    } catch (error) {
        const { status, type, message } = toHttpError(error);
        return c.json({ error: { message, type } }, status as ContentfulStatusCode);
    }
}

app.post('/v1/decisions', handleDecision);
app.post('/v1/systemone', handleDecision);

app.get('/v1/gateway/decisions/:id', (c) => {
    const decision = decisions.get(Number(c.req.param('id')));
    return decision ? c.json(decision) : c.json({ error: { message: 'No such decision; the gateway keeps the last 200', type: 'not_found' } }, 404);
});

app.get('/v1/gateway/decisions', (c) => {
    const limit = Math.min(Math.max(Number(c.req.query('limit') ?? 50) || 50, 1), 200);
    return c.json({ object: 'list', data: decisions.list(limit, c.req.query('model') || undefined) });
});

app.get('/v1/images/models', async (c) => {
    const models = await listImageModels(imageProviders);
    return c.json({ object: 'list', data: models.map(({ id, ownedBy }) => ({ id, object: 'model', created: 0, owned_by: ownedBy })) });
});

app.post('/v1/images/generations', async (c) => {
    let body: Record<string, unknown>;
    try {
        body = await c.req.json();
    } catch {
        return c.json({ error: { message: 'Invalid JSON body', type: 'invalid_request_error' } }, 400);
    }
    try {
        return c.json(await generateImages(imageProviders, body, attempt => logRequest({
            provider: attempt.provider,
            model: attempt.model,
            status: attempt.ok ? 'success' : 'error',
            latencyMs: attempt.latencyMs,
            ...(attempt.error ? { error: attempt.error.slice(0, 500) } : {}),
        })));
    } catch (error) {
        const { status, type, message } = toHttpError(error);
        return c.json({ error: { message, type } }, status as ContentfulStatusCode);
    }
});

app.get('/v1/models', (c) => {
    return c.json({
        object: 'list',
        data: modelList()
    });
});

app.post('/v1/chat/completions', async (c) => {
    return app.fetch(new Request(new URL(c.req.url).href.replace('/v1/chat/completions', '/api/chat/completions'), {
        method: 'POST',
        headers: c.req.raw.headers,
        body: c.req.raw.body
    }));
});

interface StreamTranslator {
    start(): string[];
    push(chunk: Record<string, any>): string[];
    finish(): string[];
}

function translatedStream(body: ReadableStream<Uint8Array> | null, translator: StreamTranslator, headers: Record<string, string>) {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
        async start(controller) {
            const send = (events: string[]) => events.forEach(item => controller.enqueue(encoder.encode(item)));
            send(translator.start());
            try {
                for await (const line of readLines(body)) {
                    if (!line.startsWith('data:')) continue;
                    const data = line.slice(5).trim();
                    if (data === '[DONE]') break;
                    let chunk: Record<string, any>;
                    try {
                        chunk = JSON.parse(data);
                    } catch {
                        continue;
                    }
                    send(translator.push(chunk));
                }
                send(translator.finish());
            } catch (error) {
                send(translator.push({ error: { message: errorText(error) } }));
            }
            controller.close();
        }
    });
    return new Response(stream, {
        headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', ...headers },
    });
}

async function handleResponses(c: Context) {
    let body: Record<string, any>;
    try {
        body = await c.req.json();
    } catch {
        return c.json({ error: { message: 'Invalid JSON body', type: 'invalid_request_error' } }, 400);
    }
    const { request, routes } = responsesToChatRequest(body);
    const headers = new Headers({ 'content-type': 'application/json' });
    const authorization = c.req.header('authorization');
    if (authorization) headers.set('authorization', authorization);
    const requestId = requestIds.get(c.req.raw);
    if (requestId) headers.set('x-request-id', requestId);
    const streaming = Boolean(body.stream);
    const includeReasoning = Boolean(body.reasoning?.summary);
    const chat = await app.fetch(new Request(new URL('/api/chat/completions', c.req.url), {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...request, stream: streaming }),
    }));
    const passthrough: Record<string, string> = {};
    for (const name of ['x-gateway-route', 'retry-after']) {
        const value = chat.headers.get(name);
        if (value) passthrough[name] = value;
    }
    if (!chat.ok) return c.json(await chat.json().catch(() => ({})), chat.status as ContentfulStatusCode, passthrough);
    if (!streaming) {
        return c.json(chatResponseToResponses(await chat.json() as Record<string, any>, routes, includeReasoning), 200, passthrough);
    }
    const responseId = `resp_${crypto.randomUUID().replaceAll('-', '').slice(0, 24)}`;
    const model = typeof body.model === 'string' ? body.model : 'auto';
    return translatedStream(chat.body, new ResponsesStreamTranslator(responseId, model, routes, includeReasoning), passthrough);
}

async function handleMessages(c: Context) {
    let body: Record<string, any>;
    try {
        body = await c.req.json();
    } catch {
        return c.json(anthropicError(400, 'Invalid JSON body'), 400);
    }
    if (!Array.isArray(body.messages) || !body.messages.length) {
        return c.json(anthropicError(400, 'messages must be a non-empty array'), 400);
    }
    const headers = new Headers({ 'content-type': 'application/json' });
    const token = bearerToken(c.req.header('authorization')) ?? c.req.header('x-api-key');
    if (token) headers.set('authorization', `Bearer ${token}`);
    const requestId = requestIds.get(c.req.raw);
    if (requestId) headers.set('x-request-id', requestId);
    const streaming = Boolean(body.stream);
    const includeThinking = body.thinking?.type === 'enabled';
    const requestedModel = typeof body.model === 'string' ? body.model : 'auto';
    const chat = await app.fetch(new Request(new URL('/api/chat/completions', c.req.url), {
        method: 'POST',
        headers,
        body: JSON.stringify({ ...anthropicToChatRequest(body), stream: streaming }),
    }));
    const passthrough: Record<string, string> = {};
    for (const name of ['x-gateway-route', 'retry-after']) {
        const value = chat.headers.get(name);
        if (value) passthrough[name] = value;
    }
    if (!chat.ok) {
        const payload = await chat.json().catch(() => ({})) as Record<string, any>;
        return c.json(anthropicError(chat.status, payload?.error?.message ?? 'Upstream error'), chat.status as ContentfulStatusCode, passthrough);
    }
    if (!streaming) {
        const payload = await chat.json() as Record<string, any>;
        return c.json(chatToAnthropicMessage(payload, requestedModel, includeThinking), 200, passthrough);
    }
    const translator = new AnthropicStreamTranslator(`msg_${crypto.randomUUID().replaceAll('-', '').slice(0, 24)}`, requestedModel, includeThinking);
    return translatedStream(chat.body, translator, passthrough);
}

app.post('/v1/messages', handleMessages);
app.post('/api/v1/messages', handleMessages);
app.post('/v1/messages/count_tokens', async (c) => {
    const body = await c.req.json().catch(() => null);
    if (!body) return c.json(anthropicError(400, 'Invalid JSON body'), 400);
    return c.json({ input_tokens: estimateInputTokens(body) });
});

app.post('/v1/responses', handleResponses);
app.post('/api/v1/responses', handleResponses);

export async function startUnifiedServer() {
    await openAccountsSecret();
    ensureInstanceKey();
    loadModelStatistics();
    syncCustomProviders();
    await refreshModelLists();
    scheduleModelRefresh();
    const modelCount = allModels.length;

    serve({
        fetch: app.fetch,
        port,
        hostname: host,
        idleTimeout: 255,
        websocket,
    });

    console.log(`
  Switchyard — OpenAI- and Anthropic-compatible API

  Endpoint: http://${host === '0.0.0.0' ? 'localhost' : host}:${port}
  Models:   ${modelCount} total (fetched from upstream APIs)

  Providers: deepseek (web chat); ${API_KEY_PROVIDERS.map(provider => provider.id).join(' ')} (API keys, fallback)
  API providers need a key in .env or in the desktop app

  ${apiKey ? 'API key required (GATEWAY_API_KEY).' : 'No API key required. Set GATEWAY_API_KEY to protect the API.'} Configure OpenCode:
    OPENCODE_API_URL=http://${host === '0.0.0.0' ? 'localhost' : host}:${port}
    OPENCODE_API_KEY=${apiKey ? '<GATEWAY_API_KEY>' : ''}

  Browser tools (Switchyard extension) over MCP:
    claude mcp add --transport http switchyard-browser http://${host === '0.0.0.0' ? 'localhost' : host}:${port}/mcp
`);
}

if (import.meta.main) {
    startUnifiedServer().catch(error => {
        console.error(error instanceof Error ? error.message : error);
        process.exit(1);
    });
}
