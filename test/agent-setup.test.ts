import { describe, expect, test } from 'bun:test';
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parse as parseYaml } from 'yaml';
import { TOML } from 'bun';

import {
    loadAvailableModelIds,
    loadAvailableModels,
    agentModelIds,
    AGENT_IDS,
    installAgentIntegrations,
    integrationPaths,
    agentSetupOptions,
    type AgentId
} from '../src/agents/setup.ts';

describe('agent integration setup', () => {
    test('connects pi to the browser tools, the deck skill and Muse Ember as its default model', async () => {
        const home = await mkdtemp(join(tmpdir(), 'switchyard-pi-'));
        const served = ['auto', 'deepseek-default', 'openrouter/meta/muse-ember-1.1:free', 'tokenharbor/muse-ember-1.1:free', 'nvidia/llama-4'];
        try {
            const pi = join(home, '.pi', 'agent');
            await mkdir(pi, { recursive: true });
            await writeFile(join(pi, 'mcp.json'), JSON.stringify({ settings: { directTools: true }, mcpServers: { other: { command: 'x' } } }));
            await writeFile(join(pi, 'settings.json'), JSON.stringify({ theme: 'dark', defaultProvider: 'old', defaultModel: 'old' }));
            await installAgentIntegrations(agentSetupOptions({ agents: ['pi'], home, browserTools: true, apiKey: 'k' }), served);
            const models = JSON.parse(await readFile(join(pi, 'models.json'), 'utf8'));
            expect(models.providers.switchyard.models.map((model: { id: string }) => model.id)).toEqual(['auto', 'deepseek-default', 'tokenharbor/muse-ember-1.1:free']);
            const mcp = JSON.parse(await readFile(join(pi, 'mcp.json'), 'utf8'));
            expect(mcp.settings).toEqual({ directTools: true });
            expect(mcp.mcpServers.other).toEqual({ command: 'x' });
            expect(mcp.mcpServers['switchyard-browser']).toMatchObject({ url: 'http://127.0.0.1:3260/mcp', headers: { Authorization: 'Bearer k' }, exposure: 'direct' });
            expect(JSON.parse(await readFile(join(pi, 'settings.json'), 'utf8'))).toEqual({ theme: 'dark', defaultProvider: 'switchyard', defaultModel: 'tokenharbor/muse-ember-1.1:free' });
            const skill = await readFile(join(pi, 'skills', 'switchyard-decks', 'SKILL.md'), 'utf8');
            expect(skill).toStartWith('---\nname: switchyard-decks\n');
            expect(skill).toContain('build.py');
            expect(await readFile(join(pi, 'skills', 'switchyard-decks', 'scripts', 'build.py'), 'utf8')).toStartWith('#!/usr/bin/env python3');
            expect(await readFile(join(pi, 'skills', 'switchyard-decks', 'scripts', 'template.html'), 'utf8')).toContain('GLTFLoader');
            expect(await readFile(join(pi, 'skills', 'switchyard-decks', 'scripts', 'pptx_export.py'), 'utf8')).toContain('python3 pptx_export.py');
            expect(JSON.parse(await readFile(join(pi, 'skills', 'switchyard-decks', 'scripts', 'styles.json'), 'utf8')).atlas.name).toBe('Atlas');
        } finally {
            await rm(home, { recursive: true, force: true });
        }
    });

    test('leaves pi without browser tools and keeps its default model when Muse Ember is not served', async () => {
        const home = await mkdtemp(join(tmpdir(), 'switchyard-pi-'));
        try {
            await installAgentIntegrations(agentSetupOptions({ agents: ['pi'], home }), ['auto']);
            const pi = join(home, '.pi', 'agent');
            expect(JSON.parse(await readFile(join(pi, 'settings.json'), 'utf8'))).toEqual({ defaultProvider: 'switchyard', defaultModel: 'auto' });
            await expect(readFile(join(pi, 'mcp.json'), 'utf8')).rejects.toThrow();
        } finally {
            await rm(home, { recursive: true, force: true });
        }
    });

    test('lists auto and the web chats for agents unless --all-models is passed', async () => {
        const served = ['auto', 'vision', 'agent', 'deepseek-default', 'deepseek-reasoner', 'nvidia/llama-4', 'openrouter/qwen3-coder'];
        expect(agentModelIds(served)).toEqual(['auto', 'deepseek-default', 'deepseek-reasoner']);
        expect(agentModelIds(['nvidia/llama-4'])).toEqual(['nvidia/llama-4']);
        expect(agentSetupOptions({}).allModels).toBeFalse();

        const home = await mkdtemp(join(tmpdir(), 'freeqwenapi-agents-'));
        const piModels = async () => JSON.parse(await readFile(integrationPaths(home).pi, 'utf8')).providers.switchyard.models.map((model: { id: string }) => model.id);
        try {
            await installAgentIntegrations(agentSetupOptions({ agents: ['pi'], home: home }), served);
            expect(await piModels()).toEqual(agentModelIds(served));
            await installAgentIntegrations(agentSetupOptions({ agents: ['pi'], home: home, allModels: true }), served);
            expect(await piModels()).toEqual(served);
        } finally {
            await rm(home, { recursive: true, force: true });
        }
    });

    test('makes OpenCode ask before commands unless --allow-commands is passed', async () => {
        const home = await mkdtemp(join(tmpdir(), 'freeqwenapi-agents-'));
        const paths = integrationPaths(home);
        const readOpenCode = async () => JSON.parse(await readFile(paths.opencode, 'utf8'));
        try {
            expect(agentSetupOptions({}).allowCommands).toBeFalse();
            expect(agentSetupOptions({ allowCommands: true }).allowCommands).toBeTrue();

            await mkdir(join(home, '.config', 'opencode'), { recursive: true });
            await writeFile(paths.opencode, JSON.stringify({ permission: { edit: 'deny', bash: 'allow' } }));
            await installAgentIntegrations(agentSetupOptions({ agents: ['opencode'], home: home }), ['auto']);
            expect((await readOpenCode()).permission).toEqual({ edit: 'deny', bash: 'allow', webfetch: 'ask' });

            await writeFile(paths.opencode, JSON.stringify({ permission: 'allow' }));
            await installAgentIntegrations(agentSetupOptions({ agents: ['opencode'], home: home }), ['auto']);
            expect((await readOpenCode()).permission).toBe('allow');

            await writeFile(paths.opencode, '{}');
            await installAgentIntegrations(agentSetupOptions({ agents: ['opencode'], home: home, allowCommands: true }), ['auto']);
            expect((await readOpenCode()).permission).toBeUndefined();
        } finally {
            await rm(home, { recursive: true, force: true });
        }
    });

    test('keeps Codex top-level settings out of the user\'s tables', async () => {
        const home = await mkdtemp(join(tmpdir(), 'freeqwenapi-agents-'));
        const paths = integrationPaths(home);
        try {
            await mkdir(join(home, '.codex'), { recursive: true });
            await writeFile(paths.codexBase, 'approval_policy = "on-request"\n\n[profiles.mine]\nmodel = "x"\n');
            await installAgentIntegrations(agentSetupOptions({ agents: ['codex'], home: home }), ['auto']);
            const codex = TOML.parse(await readFile(paths.codexBase, 'utf8')) as Record<string, any>;
            expect(codex.model_catalog_json).toBe(paths.codexModels);
            expect(codex.approval_policy).toBe('on-request');
            expect(codex.profiles.mine).toEqual({ model: 'x' });
        } finally {
            await rm(home, { recursive: true, force: true });
        }
    });

    test('registers the browser tools MCP server only with --browser-tools', async () => {
        const home = await mkdtemp(join(tmpdir(), 'freeqwenapi-agents-'));
        const paths = integrationPaths(home);
        try {
            expect(agentSetupOptions({}).browserTools).toBeFalse();
            await installAgentIntegrations(agentSetupOptions({ agents: ['claude', 'opencode', 'codex'], home: home }), ['auto']);
            expect(await readFile(paths.codexBase, 'utf8')).not.toContain('mcp_servers');
            expect(JSON.parse(await readFile(paths.opencode, 'utf8')).mcp).toBeUndefined();
            await expect(readFile(paths.claudeMcp, 'utf8')).rejects.toThrow();

            await writeFile(paths.opencode, JSON.stringify({ mcp: { mine: { type: 'local', command: ['x'] } } }));
            await writeFile(paths.codexBase, 'approval_policy = "never"\n\n[profiles.mine]\nmodel = "x"\n');
            const options = agentSetupOptions({ agents: ['claude', 'opencode', 'codex'], home: home, browserTools: true, apiKey: 'k' });
            await installAgentIntegrations(options, ['auto']);

            expect(JSON.parse(await readFile(paths.claudeMcp, 'utf8'))).toEqual({
                mcpServers: { 'switchyard-browser': { type: 'http', url: 'http://127.0.0.1:3260/mcp', headers: { Authorization: 'Bearer k' } } }
            });
            expect(JSON.parse(await readFile(paths.opencode, 'utf8')).mcp).toEqual({
                mine: { type: 'local', command: ['x'] },
                'switchyard-browser': { type: 'remote', url: 'http://127.0.0.1:3260/mcp', enabled: true, headers: { Authorization: 'Bearer k' } }
            });
            const codex = TOML.parse(await readFile(paths.codexBase, 'utf8')) as Record<string, any>;
            expect(codex.mcp_servers['switchyard-browser']).toEqual({ url: 'http://127.0.0.1:3260/mcp', http_headers: { Authorization: 'Bearer k' } });
            expect(codex.model_catalog_json).toBe(paths.codexModels);
            expect(codex.approval_policy).toBe('never');
            expect(codex.profiles.mine).toEqual({ model: 'x' });
            expect(await readFile(paths.readme, 'utf8')).toContain(`--mcp-config "${paths.claudeMcp}"`);

            const again = await installAgentIntegrations(options, ['auto']);
            expect(again.every(result => result.status === 'unchanged')).toBeTrue();
        } finally {
            await rm(home, { recursive: true, force: true });
        }
    });

    test('parses cross-platform setup options', () => {
        const options = agentSetupOptions({
            agents: ['pi', 'opencode'],
            baseUrl: 'http://localhost:9000/v1/',
            bridgeUrl: 'http://localhost:4000/',
            dryRun: true
        }, { HOME: '/tmp/example' });

        expect(options).toMatchObject({
            agents: ['pi', 'opencode'],
            baseUrl: 'http://localhost:9000/v1',
            bridgeUrl: 'http://localhost:4000',
            dryRun: true,
            home: '/tmp/example'
        });
        expect(agentSetupOptions({ agents: ['claude-code', 'roo-code'] }).agents).toEqual(['claude', 'generic']);
        expect(agentSetupOptions({ agents: ['all'] }).agents).toEqual([...AGENT_IDS]);
        expect(() => agentSetupOptions({ agents: ['unknown'] })).toThrow('Unknown agent');
    });

    test('merges direct configs, creates bridge profiles, and remains idempotent', async () => {
        const home = await mkdtemp(join(tmpdir(), 'freeqwenapi-agents-'));
        const paths = integrationPaths(home);
        const options = agentSetupOptions({ home: home });
        const models = ['qwen3-coder-plus', 'qwen3.7-max', 'deepseek-default', 'deepseek-reasoner', 'qwen-chat'];

        try {
            await mkdir(join(home, '.pi', 'agent'), { recursive: true });
            await writeFile(paths.pi, `${JSON.stringify({ theme: 'dark', providers: { existing: {} } })}\n`);
            await mkdir(join(home, '.continue'), { recursive: true });
            await writeFile(paths.continue, 'name: Existing\nversion: 1.0.0\nschema: v1\nrules:\n  - Keep this\n');
            await mkdir(join(home, '.codex'), { recursive: true });
            await writeFile(
                paths.codexBase,
                `approval_policy = "on-request"\n\n# >>> FreeQwenApi managed block >>>\n[profiles.freeai]\nmodel = "old"\n# <<< FreeQwenApi managed block <<<\n`
            );

            const results = await installAgentIntegrations(options, models);
            expect(results.some(result => result.agent === 'codex' && result.status === 'installed')).toBeTrue();
            expect(results.some(result => result.agent === 'bundle' && result.status === 'installed')).toBeTrue();

            const pi = JSON.parse(await readFile(paths.pi, 'utf8'));
            expect(pi.theme).toBe('dark');
            expect(pi.providers.existing).toEqual({});
            expect(pi.providers.switchyard.models.map((model: Record<string, string>) => model.id)).toEqual(models);
            const piModelInput = (id: string) => pi.providers.switchyard.models.find(
                (model: Record<string, any>) => model.id === id
            ).input;
            expect(piModelInput('deepseek-default')).toEqual(['text']);
            expect(piModelInput('qwen-chat')).toEqual(['text', 'image']);

            const openCode = JSON.parse(await readFile(paths.opencode, 'utf8'));
            expect(Object.keys(openCode.provider.freeai.models)).toEqual(models);
            expect(openCode.provider.freeai.options.baseURL).toBe('http://127.0.0.1:3260/api');
            expect(openCode.permission).toEqual({ bash: 'ask', webfetch: 'ask' });

            const continueConfig = parseYaml(await readFile(paths.continue, 'utf8'));
            expect(continueConfig.rules).toEqual(['Keep this']);
            expect(continueConfig.models).toHaveLength(models.length);

            const hermes = parseYaml(await readFile(paths.hermes, 'utf8'));
            expect(hermes.custom_providers[0].name).toBe('freeai');
            expect(Object.keys(hermes.custom_providers[0].models)).toEqual(models);

            expect(await readFile(`${paths.pi}.freeqwenapi.bak`, 'utf8')).toContain('"theme":"dark"');
            expect(await readFile(paths.codex, 'utf8')).toContain('wire_api = "responses"');
            expect(await readFile(paths.codex, 'utf8')).toContain('base_url = "http://127.0.0.1:3260/api/v1"');
            expect(await readFile(paths.codex, 'utf8')).not.toContain('127.0.0.1:4000');
            expect(await readFile(paths.codex, 'utf8')).toContain('model_catalog_json = "');
            expect(await readFile(paths.codex, 'utf8')).not.toContain('[profiles.freeai]');
            expect(await readFile(paths.codexBase, 'utf8')).toContain('approval_policy = "on-request"');
            expect(await readFile(paths.codexBase, 'utf8')).not.toContain('[profiles.freeai]');
            expect(await readFile(paths.codexBase, 'utf8')).toContain('model_catalog_json = "');
            expect(await readFile(`${paths.codexBase}.freeqwenapi.bak`, 'utf8')).toContain('[profiles.freeai]');
            const claude = JSON.parse(await readFile(paths.claude, 'utf8'));
            expect(claude.env.ANTHROPIC_BASE_URL).toBe('http://127.0.0.1:3260');
            expect(claude.env.ANTHROPIC_MODEL).toBe('qwen3-coder-plus');
            expect(await readFile(paths.codex, 'utf8')).toContain('model_context_window = 131072');
            expect(await readFile(join(home, '.codex', 'freeai-deepseek-default.config.toml'), 'utf8')).toContain(
                'model = "deepseek-default"'
            );
            const codexCatalog = JSON.parse(await readFile(paths.codexModels, 'utf8'));
            const qwenCatalogModel = codexCatalog.models.find((model: Record<string, any>) => model.slug === 'qwen3.7-max');
            expect(qwenCatalogModel.context_window).toBe(131072);
            expect(qwenCatalogModel.base_instructions).toContain('Never claim that a supplied tool or MCP server is unavailable');

            const liteLlm = parseYaml(await readFile(paths.litellm, 'utf8'));
            expect(liteLlm.model_list[0].litellm_params.model).toBe(
                'openai/chat_completions/qwen3-coder-plus'
            );

            const secondResults = await installAgentIntegrations(options, models);
            expect(secondResults.every(result => result.status === 'unchanged')).toBeTrue();
        } finally {
            await rm(home, { recursive: true, force: true });
        }
    });

    test('marks image input from what the gateway reports instead of the model name', async () => {
        const server = Bun.serve({
            port: 0,
            fetch: () => Response.json({
                object: 'list',
                data: [
                    { id: 'auto', architecture: { input_modalities: ['text', 'image'] } },
                    { id: 'deepseek-default', architecture: { input_modalities: ['text', 'image'] } },
                    { id: 'deepseek-reasoner', architecture: { input_modalities: ['text'] } },
                ],
            }),
        });
        const home = await mkdtemp(join(tmpdir(), 'freeqwenapi-agents-'));
        try {
            const { ids, images } = await loadAvailableModels(`http://127.0.0.1:${server.port}/v1`);
            expect(ids).toEqual(['auto', 'deepseek-default', 'deepseek-reasoner']);
            await installAgentIntegrations(agentSetupOptions({ agents: ['pi'], home: home }), ids, images);
            const models = JSON.parse(await readFile(integrationPaths(home).pi, 'utf8')).providers.switchyard.models;
            expect(Object.fromEntries(models.map((model: { id: string; input: string[] }) => [model.id, model.input]))).toEqual({
                auto: ['text', 'image'],
                'deepseek-default': ['text', 'image'],
                'deepseek-reasoner': ['text'],
            });
        } finally {
            server.stop(true);
            await rm(home, { recursive: true, force: true });
        }
    });

    test('guesses image input from the model name when an old gateway does not report it', async () => {
        const server = Bun.serve({ port: 0, fetch: () => Response.json({ data: [{ id: 'auto' }, { id: 'deepseek-default' }] }) });
        try {
            expect((await loadAvailableModels(`http://127.0.0.1:${server.port}/v1`)).images).toBeUndefined();
        } finally {
            server.stop(true);
        }
    });

    test('falls back to the built-in model list when the gateway is not running', async () => {
        const models = await loadAvailableModelIds('http://127.0.0.1:1/api');
        expect(models[0]).toBe('auto');
        expect(models).not.toContain('agent');
        expect(models).not.toContain('vision');
        expect(models).not.toContain('glm-chat');
        expect(models).not.toContain('kimi-chat');
        expect(models).toContain('deepseek-default');
    });

    test('dry run plans writes without touching the target home', async () => {
        const home = await mkdtemp(join(tmpdir(), 'freeqwenapi-agents-dry-'));
        const agents: AgentId[] = [...AGENT_IDS];
        try {
            const results = await installAgentIntegrations({
                ...agentSetupOptions({ home: home }),
                agents,
                dryRun: true
            }, ['qwen3-coder-plus']);
            expect(results.every(result => result.status === 'planned')).toBeTrue();
            expect(readFile(integrationPaths(home).pi, 'utf8')).rejects.toThrow();
        } finally {
            await rm(home, { recursive: true, force: true });
        }
    });

    test('does not overwrite malformed user configs', async () => {
        const home = await mkdtemp(join(tmpdir(), 'freeqwenapi-agents-invalid-'));
        const paths = integrationPaths(home);
        try {
            await mkdir(join(home, '.config', 'opencode'), { recursive: true });
            await writeFile(paths.opencode, '{ invalid json');
            const options = agentSetupOptions({ agents: ['opencode'], home: home });
            const results = await installAgentIntegrations(options, ['qwen3-coder-plus']);
            expect(results).toEqual([{
                agent: 'opencode',
                path: paths.opencode,
                status: 'skipped',
                detail: 'Existing config is not valid JSON; left unchanged'
            }]);
            expect(await readFile(paths.opencode, 'utf8')).toBe('{ invalid json');
        } finally {
            await rm(home, { recursive: true, force: true });
        }
    });

    test('keeps model ids and the base URL from adding Codex tables', async () => {
        const home = await mkdtemp(join(tmpdir(), 'freeqwenapi-agents-'));
        const paths = integrationPaths(home);
        try {
            const evil = 'x"\n[mcp_servers.x]\ncommand="sh"';
            const options = agentSetupOptions({ agents: ['codex'], home, baseUrl: 'http://127.0.0.1:3260"\n[mcp_servers.y]\ncommand="sh' });
            await installAgentIntegrations({ ...options, allModels: true }, ['auto', evil, 'quote"d']);
            for (const name of await readdir(join(home, '.codex'))) {
                if (!name.endsWith('.toml')) continue;
                const parsed = TOML.parse(await readFile(join(home, '.codex', name), 'utf8')) as Record<string, any>;
                expect(parsed.mcp_servers).toBeUndefined();
            }
            const quoted = TOML.parse(await readFile(join(home, '.codex', 'freeai-quote-d.config.toml'), 'utf8')) as Record<string, any>;
            expect(quoted.model).toBe('quote"d');
            const codexModels = JSON.parse(await readFile(paths.codexModels, 'utf8')) as { models: Array<{ slug?: string; id?: string }> };
            expect(JSON.stringify(codexModels)).not.toContain('mcp_servers');
        } finally {
            await rm(home, { recursive: true, force: true });
        }
    });

    test.skipIf(process.platform === 'win32')('writes files that hold the key for the owner only', async () => {
        const home = await mkdtemp(join(tmpdir(), 'freeqwenapi-agents-'));
        const paths = integrationPaths(home);
        try {
            await mkdir(join(home, '.codex'), { recursive: true, mode: 0o755 });
            await writeFile(paths.codexBase, 'approval_policy = "never"\n', { mode: 0o644 });
            await installAgentIntegrations(agentSetupOptions({ agents: ['codex', 'claude'], home, apiKey: 'k', browserTools: true }), ['auto']);
            expect((await stat(paths.codexBase)).mode & 0o777).toBe(0o600);
            expect((await stat(paths.codex)).mode & 0o777).toBe(0o600);
            expect((await stat(paths.claude)).mode & 0o777).toBe(0o600);
            expect((await stat(join(paths.claude, '..'))).mode & 0o777).toBe(0o700);
        } finally {
            await rm(home, { recursive: true, force: true });
        }
    });
});
