import { describe, expect, test } from 'bun:test';

import {
    extractFirstToolCallObject,
    stripLeadingCallTail,
    stripEmptyFences,
    hasFabricatedTranscript,
    deniesTool,
    describesShellCommand,
    hasRejectedToolCall,
    isUnparsedToolCall,
    isBrokenToolCall,
    isToolCallFragment,
    stripRejectedToolCalls,
    hasObviouslyBrokenEditArguments,
    recoverSimpleToolCalls,
    recoverBrokenBashToolCall,
    recoverChineseStyleToolCall,
    recoverFencedShellToolCalls,
    recoverProseStyleToolCalls,
    recoverXmlStyleToolCall,
    recoverTranscriptStyleToolCalls,
    stripFabricatedTranscript,
    parseToolCallJson,
    normalizeToolDefinitions,
    repairEditArguments,
    repairToolCallJsonKeys,
    toolsToPrompt
} from '../src/core/tools/tool-calls.ts';

describe('tool call JSON repair', () => {
    test('repairs whitespace inserted into known argument keys', () => {
        const broken = '{"tool_calls":[{"name":"edit","arguments":{"path":"/tmp/a.css","edit\n s":[{"oldText":"a","newText":"b"}]}}]}';
        const repaired = repairToolCallJsonKeys(broken);

        expect(JSON.parse(repaired).tool_calls[0].arguments.edits).toEqual([
            { oldText: 'a', newText: 'b' }
        ]);
    });

    test('does not alter whitespace inside argument values', () => {
        const source = '{"tool_calls":[{"name":"write","arguments":{"content":"edit s and old Text"}}]}';

        expect(repairToolCallJsonKeys(source)).toBe(source);
    });

    test('rejects missing JavaScript delimiters in edit replacements', () => {
        expect(hasObviouslyBrokenEditArguments({
            edits: [{
                newText: 'document.querySelector(.fighter-card[data-index="${index}"]);'
            }]
        })).toBeTrue();

        expect(hasObviouslyBrokenEditArguments({
            edits: [{
                newText: 'document.querySelector(`.fighter-card[data-index="${index}"]`);'
            }]
        })).toBeFalse();
    });

    test('advertises edit alongside safer writing tools', () => {
        const prompt = toolsToPrompt([
            { function: { name: 'edit', parameters: { type: 'object' } } },
            { function: { name: 'write', parameters: { type: 'object' } } }
        ]);

        expect(prompt).toContain('edit, write');
        expect(prompt).toContain('"name": "edit"');
    });

    test('advertises edit when it is the only supplied tool', () => {
        const prompt = toolsToPrompt([
            { function: { name: 'edit', parameters: { type: 'object' } } }
        ]);

        expect(prompt).toContain('Available tool names exactly:\nedit');
    });

    test('tells models to call concrete Playwright tools instead of MCP server labels', () => {
        const namespaceTools = [{
            type: 'namespace',
            name: 'mcp__playwright',
            tools: [
                { type: 'function', name: 'browser_navigate', parameters: { type: 'object' } },
                { type: 'function', name: 'browser_snapshot', parameters: { type: 'object' } }
            ]
        }];
        const prompt = toolsToPrompt(namespaceTools);

        expect(prompt).toContain('Never call bare mcp__playwright');
        expect(prompt).toContain('mcp__playwright.browser_navigate');
        expect(normalizeToolDefinitions(namespaceTools)[0].function.qualified_name).toBe('mcp__playwright.browser_navigate');
        const call = parseToolCallJson(
            '{"tool_calls":[{"name":"mcp__playwright.browser_navigate","arguments":{"url":"https://example.com"}}]}',
            namespaceTools
        )?.[0].function;
        expect(call?.name).toBe('browser_navigate');
        expect(call?.namespace).toBe('mcp__playwright');
    });

    test('requires workspace inspection before codebase claims', () => {
        const prompt = toolsToPrompt([
            { function: { name: 'ls', parameters: { type: 'object' } } },
            { function: { name: 'read', parameters: { type: 'object' } } }
        ]);

        expect(prompt).toContain('For codebase tasks such as implement, fix, refactor');
        expect(prompt).toContain('Never claim that a file exists, was deleted, changed, tested, or listed');
        expect(prompt).toContain('Tool call: read (path)');
    });

    test('forbids install commands and extra verification for informational questions', () => {
        const prompt = toolsToPrompt([
            { function: { name: 'bash', parameters: { type: 'object' } } },
            { function: { name: 'web_search', parameters: { type: 'object' } } }
        ]);

        expect(prompt).toContain('For purely informational questions answer from search results or knowledge');
        expect(prompt).toContain('Never run installation, download, or setup commands');
        expect(prompt).toContain('Keep prose replies concise');
    });

    test('repairs common missing backticks in JavaScript edits', () => {
        const repaired = repairEditArguments({
            edits: [{
                oldText: 'toast.textContent = ${fighters[activeIndex].name} - FIGHT;',
                newText: [
                    'const activeCard = document.querySelector(.fighter-card[data-index="${index}"]);',
                    'toast.textContent = ${fighters[activeIndex].name} — ${phrase};'
                ].join('\n')
            }]
        });

        expect(repaired.edits[0].oldText).toBe(
            'toast.textContent = `${fighters[activeIndex].name} - FIGHT`;'
        );
        expect(repaired.edits[0].newText).toContain(
            'document.querySelector(`.fighter-card[data-index="${index}"]`)'
        );
        expect(repaired.edits[0].newText).toContain(
            'toast.textContent = `${fighters[activeIndex].name} — ${phrase}`;'
        );
    });

    test('recovers write JSON content with unescaped quotes and following reads', () => {
        const broken = '{"tool_calls":[{"name":"write","arguments":{"path":"/tmp/triden\n t.json","content":"{\\n  "id": "trident"\\n}\\n"}},{"name":"write","arguments":{"path":"/tmp/fist.json","content":"{\\n  "id": "fist"\\n}\\n"}},{"name":"read","arguments":{"path":"/tmp/arena.js"}}]},{"name":"read","arguments":{"path":"/tmp/arena.html"}}]}';
        const calls = recoverSimpleToolCalls(broken);

        expect(calls).toHaveLength(4);
        expect(calls![0]).toEqual({
            name: 'write',
            arguments: { path: '/tmp/trident.json', content: '{\n  "id": "trident"\n}\n' }
        });
        expect(calls![3]).toEqual({
            name: 'read',
            arguments: { path: '/tmp/arena.html' }
        });
    });

    test('recovers broken bash quoting but rejects conversational echo calls', () => {
        const broken = '{"tool_calls":[{"name":"bash","arguments":{"command":"echo "Привет!""}}]}';

        expect(recoverBrokenBashToolCall(broken)).toEqual({
            name: 'bash',
            arguments: { command: 'echo "Привет!"' }
        });
        expect(parseToolCallJson(broken)).toBeNull();
    });

    test('recovers bash calls whose arguments were emitted as an unescaped string', () => {
        const broken = `{"tool_calls":[{"name":"bash","arguments":"{"command":"cd /tmp && python3 - <<'PY'\\nprint("ok")\\nPY\\nls -la out.png"}"}}]}\n`;
        const command = [
            "cd /tmp && python3 - <<'PY'",
            'print("ok")',
            'PY',
            'ls -la out.png'
        ].join('\n');

        expect(recoverBrokenBashToolCall(broken)).toEqual({ name: 'bash', arguments: { command } });
        expect(recoverBrokenBashToolCall(broken.trimEnd())).toEqual({ name: 'bash', arguments: { command } });
        expect(parseToolCallJson(broken, [{ function: { name: 'bash' } }])?.[0].function.arguments)
            .toBe(JSON.stringify({ command }));
    });

    test('drops wrapper braces left after a string-typed command', () => {
        expect(recoverBrokenBashToolCall('{"tool_calls":[{"name":"bash","arguments":"{"command":"pwd"}"]}\n'))
            .toEqual({ name: 'bash', arguments: { command: 'pwd' } });
        expect(recoverBrokenBashToolCall('{"tool_calls":[{"name":"bash","arguments":"{"command":"ls -la"}"}}]}\n'))
            .toEqual({ name: 'bash', arguments: { command: 'ls -la' } });
    });

    test('extracts the first tool call when prose and duplicate JSON surround it', () => {
        const content = 'Сначала изучу проект.\n{"tool_calls":[{"name":"ls","arguments":{"path":"."}}]}\n{"tool_calls":[{"name":"ls","arguments":{"path":"."}}]}';

        expect(JSON.parse(extractFirstToolCallObject(content)!).tool_calls).toHaveLength(1);
        expect(parseToolCallJson(content)?.[0].function.name).toBe('ls');
    });

    test('converts simulated XML tools into real tool calls', () => {
        expect(recoverXmlStyleToolCall('Сначала проверю.\n<bash>\nread main.py --limit 300\n</bash>')).toEqual({
            name: 'read',
            arguments: { path: 'main.py' }
        });
        expect(parseToolCallJson('<bash>\nfind . -name "*.ts"\n</bash>')?.[0].function.name).toBe('bash');
        expect(recoverXmlStyleToolCall('<function=read>\n<parameter=filePath>\n/home/kravchenski/projects/NODE.JS/FreeQwenApi/README.md</filePath>\n</parameter>\n</function>')).toEqual({
            name: 'read',
            arguments: { filepath: '/home/kravchenski/projects/NODE.JS/FreeQwenApi/README.md' }
        });
        expect(parseToolCallJson('<function=read>\n<parameter=filePath>\n/home/kravchenski/projects/NODE.JS/FreeQwenApi/README.md</filePath>\n</parameter>\n</function>')?.[0].function.name).toBe('read');
        const multiParam = '<function=context7_query-docs>\n<parameter=libraryId>\n/websites/nuxt_4_x\n</parameter>\n<parameter=query>\nnuxt context mcp integration\n</parameter>\n</function>';
        expect(recoverXmlStyleToolCall(multiParam)).toEqual({
            name: 'context7_query-docs',
            arguments: { libraryid: '/websites/nuxt_4_x', query: 'nuxt context mcp integration' }
        });
        expect(parseToolCallJson(multiParam, [{ function: { name: 'context7_query-docs' } }])?.[0].function.name).toBe('context7_query-docs');
    });

    test('converts simulated Chinese-style tools into real tool calls', () => {
        const content = 'Сначала посмотрю файл.\n[调用 read] [{"path": "/tmp/arena.html"}]\n[调用 bash] [{"command": "ls"}]';

        expect(recoverChineseStyleToolCall(content)).toEqual({
            name: 'read',
            arguments: { path: '/tmp/arena.html' }
        });
        expect(parseToolCallJson(content)?.[0].function.name).toBe('read');
    });

    test('converts prose-style tool calls into multiple real tool calls', () => {
        const content = [
            'Сначала проверим текущие файлы.',
            '',
            'Tool call: read (heintai/js/arena-main.js)',
            '',
            'Tool call: read (heintai/js/index.js)',
            '',
            'Tool call: read (heintai/js/three-bg.js)'
        ].join('\n');

        expect(recoverProseStyleToolCalls(content)).toEqual([
            { name: 'read', arguments: { path: 'heintai/js/arena-main.js' } },
            { name: 'read', arguments: { path: 'heintai/js/index.js' } },
            { name: 'read', arguments: { path: 'heintai/js/three-bg.js' } }
        ]);
        const calls = parseToolCallJson(content);
        expect(calls).toHaveLength(3);
        expect(calls?.map(call => JSON.parse(call.function.arguments).path)).toEqual([
            'heintai/js/arena-main.js',
            'heintai/js/index.js',
            'heintai/js/three-bg.js'
        ]);
    });

    test('converts prose-style JSON arguments and rejects malformed arguments', () => {
        expect(recoverProseStyleToolCalls('Tool call: read ({"path":"main.ts"})')).toEqual([
            { name: 'read', arguments: { path: 'main.ts' } }
        ]);
        expect(recoverProseStyleToolCalls('Tool call: read ({"path":})')).toBeNull();
        expect(recoverProseStyleToolCalls('Tool call: unknown (anything)')).toBeNull();
    });

    test('recovers multiline write content without damaging embedded markup', () => {
        const content = [
            'Полностью заменю файл.',
            '',
            'Tool call: write (heintai/arena.html)',
            'Content: <!DOCTYPE html>',
            '<html lang="ru">',
            '<body>',
            '```',
            '<script type="module">',
            'console.log("arena");',
            '</script>',
            '```',
            '</body>',
            '</html>'
        ].join('\n');

        const calls = recoverProseStyleToolCalls(content);
        expect(calls).toHaveLength(1);
        expect(calls![0]!.name).toBe('write');
        expect(calls![0]!.arguments.path).toBe('heintai/arena.html');
        expect(calls![0]!.arguments.content).toContain('<!DOCTYPE html>');
        expect(calls![0]!.arguments.content).toContain('console.log("arena");');
        expect(parseToolCallJson(content, [{ function: { name: 'write' } }])?.[0].function.name).toBe('write');
    });

    test('recovers intentional fenced shell checks but leaves command examples as text', () => {
        const inspection = [
            'Давайте проверим текущее состояние и исправим основательно.',
            '',
            '```bash',
            'cat heintai/index.html | grep -A5 "viewport"',
            '```',
            '',
            '```bash',
            'cat heintai/css/index.css | grep -A10 "@media"',
            '```'
        ].join('\n');
        const instructions = 'Запустите эту команду:\n```bash\nbun run ci\n```';

        expect(recoverFencedShellToolCalls(inspection)).toHaveLength(2);
        expect(parseToolCallJson(inspection, [{ function: { name: 'bash' } }])).toHaveLength(2);
        expect(recoverFencedShellToolCalls(instructions)).toBeNull();
    });

    test('recovers object-style tool_calls (not array) from Sapiens model', () => {
        const text = '{"tool_calls":{"name":"context7_resolve-library-id","arguments":{"query":"Nuxt 3","libraryName":"nuxt"}},{"name":"context7_resolve-library-id","arguments":{"query":"MCP server","libraryName":"@openrouter/context7-mcp"}}';
        const result = parseToolCallJson(text, [
            { function: { name: 'context7_resolve-library-id' } },
        ]);
        expect(result).toHaveLength(2);
        expect(result![0].function.name).toBe('context7_resolve-library-id');
        expect(result![1].function.name).toBe('context7_resolve-library-id');
    });

    test('only returns tool calls that the client actually supplied', () => {
        const write = 'Tool call: write (arena.html)\nContent: <html></html>';
        const shell = 'Сначала проверю проект.\n```bash\nls -la\n```';
        const json = '{"tool_calls":[{"name":"write","arguments":{"path":"arena.html","content":"ok"}}]}';

        expect(parseToolCallJson(write, [{ function: { name: 'read' } }])).toBeNull();
        expect(parseToolCallJson(shell, [{ function: { name: 'read' } }])).toBeNull();
        expect(parseToolCallJson(json, [{ function: { name: 'read' } }])).toBeNull();
        expect(parseToolCallJson(write, [{ function: { name: 'write' } }])?.[0].function.name).toBe('write');
    });
});

describe('transcript-style tool calls from web chats', () => {
    const bashTool = [{ function: { name: 'bash' } }, { function: { name: 'read' } }];
    const call = (name: string, args: Record<string, unknown>) => ({ id: 'call_x', type: 'function', function: { name, arguments: JSON.stringify(args) } });
    const reply = [
        'Let me check the tools first.',
        '',
        `Assistant tool calls: ${JSON.stringify([call('bash', { command: 'python3 -V; which pip3' })])}`,
        '',
        'Tool result (bash): Python 3.12.13',
        '',
        `Assistant tool calls: ${JSON.stringify([call('bash', { command: 'echo hello' })])}`,
    ].join('\n');

    test('turns the first transcript block into a real tool call and drops the invented results', () => {
        const calls = parseToolCallJson(reply, bashTool);
        expect(calls).toHaveLength(1);
        expect(calls![0].function.name).toBe('bash');
        expect(JSON.parse(calls![0].function.arguments)).toEqual({ command: 'python3 -V; which pip3' });
        expect(stripFabricatedTranscript(reply)).toBe('Let me check the tools first.');
    });

    test('accepts object arguments and several calls in one block', () => {
        const line = `Assistant tool calls: [{"function":{"name":"bash","arguments":{"command":"ls -1 | head -5"}}},{"function":{"name":"read","arguments":"{\\"path\\":\\"a.ts\\"}"}}]`;
        expect(recoverTranscriptStyleToolCalls(line)).toEqual([
            { name: 'bash', arguments: { command: 'ls -1 | head -5' } },
            { name: 'read', arguments: { path: 'a.ts' } },
        ]);
    });

    test('recovers a bash command from a block with unescaped quotes', () => {
        const line = 'Assistant tool calls: [{"id":"call_1","type":"function","function":{"name":"bash","arguments":"{"command":"echo alive; pwd"}"}}]';
        expect(recoverTranscriptStyleToolCalls(line)).toEqual([{ name: 'bash', arguments: { command: 'echo alive; pwd' } }]);
    });

    test('rejects transcript calls to unknown tools and leaves plain answers alone', () => {
        expect(parseToolCallJson(`Assistant tool calls: ${JSON.stringify([call('rm_all', {})])}`, bashTool)).toBeNull();
        expect(recoverTranscriptStyleToolCalls('The tool result (bash) was empty.')).toBeNull();
        expect(stripFabricatedTranscript('Done.\nTool result (bash): [no output]')).toBe('Done.');
        expect(stripFabricatedTranscript('No transcript here.')).toBe('No transcript here.');
    });

    test('recovers "Tool calls:" blocks without the Assistant prefix', () => {
        const line = `Tool calls: [{"id":"call_02a47814723a39c53473b8","type":"function","function":{"name":"bash","arguments":"{\\"command\\":\\"ls\\"}"}}]`;
        expect(recoverTranscriptStyleToolCalls(line)).toEqual([{ name: 'bash', arguments: { command: 'ls' } }]);
        expect(stripFabricatedTranscript(`Let me look.\n${line}`)).toBe('Let me look.');
    });

    test('recovers named "Tool calls: <tool>" blocks followed by their JSON arguments', () => {
        const reply = [
            'Ok, building a static site instead.',
            '',
            'Tool calls: bash',
            '',
            '{"command":"cd /tmp/report && pandoc report.md -t html5 -o frag.html && grep -o \'<h1[^>]*>\' frag.html | head -20"}',
            '',
            'Tool calls: read',
            '',
            '{"path":"/tmp/report/build_site.py"}',
        ].join('\n');
        expect(parseToolCallJson(reply, bashTool)!.map(call => [call.function.name, JSON.parse(call.function.arguments)])).toEqual([
            ['bash', { command: "cd /tmp/report && pandoc report.md -t html5 -o frag.html && grep -o '<h1[^>]*>' frag.html | head -20" }],
            ['read', { path: '/tmp/report/build_site.py' }],
        ]);
        expect(stripFabricatedTranscript(reply)).toBe('Ok, building a static site instead.');
    });

    test('repairs unescaped quotes, stops at invented prose and skips repeated calls', () => {
        const reply = [
            'Tool calls: bash',
            '',
            '{"command":"cd /tmp/report && python3 build_site.py; echo "exit=$?\\"; ls -la site"}',
            '',
            'Tool calls: read',
            '',
            '{"path":"/tmp/report/build_site.py"}',
            '',
            'Tool calls: read',
            '',
            '{"path":"/tmp/report/build_site.py"}',
            '',
            'The previous calls returned nothing, running it again.',
            '',
            'Tool calls: bash',
            '',
            '{"command":"rm -rf site"}',
        ].join('\n');
        expect(recoverTranscriptStyleToolCalls(reply)).toEqual([
            { name: 'bash', arguments: { command: 'cd /tmp/report && python3 build_site.py; echo "exit=$?"; ls -la site' } },
            { name: 'read', arguments: { path: '/tmp/report/build_site.py' } },
        ]);
    });

    test('never leaks a named block whose arguments are cut off', () => {
        const reply = 'Writing the script.\n\nTool calls: write\n\n{"path":"/tmp/a.py","content":"import re\\n';
        expect(recoverTranscriptStyleToolCalls(reply)).toBeNull();
        expect(hasFabricatedTranscript(reply)).toBeTrue();
        expect(stripFabricatedTranscript(reply)).toBe('Writing the script.');
    });
});

describe('broken tool calls from web chats', () => {
    test('spots the rejection a chat writes when it swallows a tool call', () => {
        expect(hasRejectedToolCall('Done.\n\nTool bash does not exists.More text')).toBeTrue();
        expect(hasRejectedToolCall('The tool does not exist yet, so I wrote it.')).toBeFalse();
        expect(stripRejectedToolCalls('Done.\n\nTool bash does not exists.\n\n\nNext')).toBe('Done.\n\nNext');
    });

    test('spots the tail of a tool call whose start went missing', () => {
        expect(isToolCallFragment(', "out.md")\\n    print(1)"}}]}')).toBeTrue();
        expect(isToolCallFragment('print(1)"}}]}')).toBeTrue();
        expect(isToolCallFragment('{"tool_calls":[{"name":"bash","arguments":{"command":"ls"}}]}', [{ type: 'function', function: { name: 'bash' } }])).toBeFalse();
        expect(isToolCallFragment('All tests pass.')).toBeFalse();
        expect(isBrokenToolCall('Tool read does not exist')).toBeTrue();
    });

    test('spots the ways web chats garble a call when they fall back to their own tool format', () => {
        const tools = [{ type: 'function', function: { name: 'bash' } }];
        expect(isBrokenToolCall('<tool_call>\n{"command": "ls -la"}\n</tool_call>', tools)).toBeTrue();
        expect(isBrokenToolCall('<{ \'"name": "local", "arguments": {"command": "ls -la"}}\' }>', tools)).toBeTrue();
        expect(isBrokenToolCall('I do not have a tool named `bash`. The available tools are `web_search` and `code_interpreter`.', tools)).toBeTrue();
        expect(isBrokenToolCall("I don't have a bash tool (or any tools) available in this conversation, so I can't run `ls -la`.", tools)).toBeTrue();
        expect(isBrokenToolCall("I don't have access to tools here.", tools)).toBeTrue();
        expect(deniesTool("I don't have a strong opinion on the tool you picked.")).toBeFalse();
        expect(isBrokenToolCall('<tool_call>\n{"name": "bash", "arguments": {"command": "ls -la"}}\n</tool_call>', tools)).toBeFalse();
        expect(isBrokenToolCall('The build passes and all 12 tests are green.', tools)).toBeFalse();
    });
});

describe('tool call formats used by web chats and open models', () => {
    const tools = ['bash', 'read'].map(name => ({ type: 'function', function: { name } }));
    const calls = (text: string) => parseToolCallJson(text, tools)?.map(call => [call.function.name, JSON.parse(call.function.arguments)]) ?? null;
    const ls = [['bash', { command: 'ls' }]];
    const cases: Array<[string, string, unknown]> = [
        ['name with parameters', '{"name":"bash","parameters":{"command":"ls"}}', ls],
        ['two hermes tool_call tags', '<tool_call>{"name":"bash","arguments":{"command":"ls"}}</tool_call>\n<tool_call>{"name":"read","arguments":{"path":"a.ts"}}</tool_call>', [['bash', { command: 'ls' }], ['read', { path: 'a.ts' }]]],
        ['qwen-coder xml inside tool_call', '<tool_call>\n<function=read>\n<parameter=path>\na.ts\n</parameter>\n</function>\n</tool_call>', [['read', { path: 'a.ts' }]]],
        ['singular Tool call with a json block', 'Tool call: bash\n{"command":"ls"}', ls],
        ['Tool calls with a fenced json block', 'Tool calls: bash\n\n```json\n{"command":"ls"}\n```', ls],
        ['kimi functions prefix', 'functions.bash:0 {"command":"ls"}', ls],
        ['kimi special tokens', '<|tool_calls_section_begin|><|tool_call_begin|>functions.bash:0<|tool_call_argument_begin|>{"command":"ls"}<|tool_call_end|><|tool_calls_section_end|>', ls],
        ['react action', 'Thought: I need files.\nAction: bash\nAction Input: {"command":"ls"}', ls],
        ['a fenced shell block stays text', '```bash\nls -la\n```', null],
        ['a plain answer stays text', 'Action items are done. These functions: none. Nothing else to do.', null],
    ];
    for (const [name, text, expected] of cases) {
        test(name, () => expect(calls(text)).toEqual(expected as any));
    }
});

describe('cut off tool calls', () => {
    test('a fenced tool call cut off after its key counts as broken, not as an answer', () => {
        expect(isBrokenToolCall('```json\n  {\n    "tool_calls\n```')).toBeTrue();
        expect(isBrokenToolCall('```json\n{"tool_calls":[{"name":"bash"')).toBeTrue();
        expect(isBrokenToolCall('Use the tool_calls field of the response to read them.')).toBeFalse();
    });
});

describe('marked-up transcript headers', () => {
    const tools = [{ type: 'function', function: { name: 'bash' } }];
    const reply = (header: string, body: string) => `It shadows the stdlib inspect module. Let me delete it and re-run.\n\n${header}\n\n${body}`;

    test('a bold header with an empty json fence is a broken call, not an answer', () => {
        for (const header of ['<b>Tool calls:</b>', '**Tool calls:**', '<strong>Tool calls:</strong>']) {
            const text = reply(header, '```json\n\n```');
            expect(hasFabricatedTranscript(text)).toBeTrue();
            expect(isBrokenToolCall(text, tools)).toBeTrue();
            expect(stripFabricatedTranscript(text)).toBe('It shadows the stdlib inspect module. Let me delete it and re-run.');
        }
    });

    test('a bold named header with arguments becomes a real call', () => {
        const text = reply('<b>Tool calls:</b> bash', '```json\n{"command":"rm inspect.py && python3 run.py"}\n```');
        expect(parseToolCallJson(text, tools)?.map(call => JSON.parse(call.function.arguments))).toEqual([{ command: 'rm inspect.py && python3 run.py' }]);
        expect(isBrokenToolCall(text, tools)).toBeFalse();
    });
});

describe('replies that mix a swallowed call tail, prose and a cut-off call', () => {
    const tools = [{ type: 'function', function: { name: 'bash' } }];
    const reply = [
        "cd /tmp/report && .venv/bin/python - <<'PYEOF'",
        "print('slides')",
        'PYEOF"}}]}',
        '```',
        '',
        "I'll also check where the content actually ends.",
        '',
        '```json',
        '{',
        '  "tool_calls": [{"name": "bash", "arguments": {"command": "cd /tmp/report && grep -n Scenarios -A 60 report.md | head -80"}}, {"name": "bash",',
        ' "arguments": {"command": "cd /tmp/report && grep -n Integrations -A 25 report.md',
    ].join('\n');

    test('runs the complete calls of a cut-off tool_calls list', () => {
        expect(parseToolCallJson(reply, tools)?.map(call => JSON.parse(call.function.arguments))).toEqual([
            { command: 'cd /tmp/report && grep -n Scenarios -A 60 report.md | head -80' },
        ]);
        expect(isBrokenToolCall(reply, tools)).toBeFalse();
    });

    test('drops the tail of a call whose start the chat swallowed', () => {
        expect(stripLeadingCallTail(`echo hi"}}]}\n` + '```\n\nDone.')).toBe('Done.');
        expect(stripLeadingCallTail('A normal answer with "quotes"}.')).toBe('A normal answer with "quotes"}.');
        expect(stripLeadingCallTail('{"tool_calls":[{"name":"bash","arguments":{"command":"ls"}}]}')).toBe('{"tool_calls":[{"name":"bash","arguments":{"command":"ls"}}]}');
    });
});

describe('edit calls with unescaped quotes in the code', () => {
    const tools = [{ type: 'function', function: { name: 'edit' } }];
    const oldText = 'def size(text):\\n    """Estimated height."""\\n    return len(text)';
    const newText = "def size(text):\\n    \"\"\"Height with `code` spans weighted.\"\"\"\\n    return sum(len(p) for p in re.split(r'(`[^`]+`)', text))";
    const reply = `Let me fix the estimator.\n\n{"tool_calls":[{"name":"edit","arguments":{"path":"/tmp/build.py","edits":[{"oldText":"${oldText}","newText":"${newText}"},{"oldText":"A = 1","newText":"A = \\"2\\""}]}}]`;

    test('recovers the path and every edit with the quotes and newlines intact', () => {
        const calls = parseToolCallJson(reply, tools);
        expect(calls).toHaveLength(1);
        const args = JSON.parse(calls![0].function.arguments);
        expect(args.path).toBe('/tmp/build.py');
        expect(args.edits).toEqual([
            { oldText: 'def size(text):\n    """Estimated height."""\n    return len(text)', newText: "def size(text):\n    \"\"\"Height with `code` spans weighted.\"\"\"\n    return sum(len(p) for p in re.split(r'(`[^`]+`)', text))" },
            { oldText: 'A = 1', newText: 'A = "2"' },
        ]);
        expect(isBrokenToolCall(reply, tools)).toBeFalse();
    });

    test('leaves well-formed edit calls to the normal parser', () => {
        const valid = JSON.stringify({ tool_calls: [{ name: 'edit', arguments: { path: 'a.ts', edits: [{ oldText: 'x', newText: 'y' }] } }] });
        expect(JSON.parse(parseToolCallJson(valid, tools)![0].function.arguments)).toEqual({ path: 'a.ts', edits: [{ oldText: 'x', newText: 'y' }] });
    });
});

describe('empty DeepSeek DSML blocks', () => {
    const tools = [{ type: 'function', function: { name: 'bash' } }];
    const reply = "I'll verify the two slides you flagged look clean now.\n\n<｜｜DSML｜｜ calls>\n</｜｜DSML｜｜ calls>";

    test('an empty calls block is a broken call and its wrapper never reaches the agent', () => {
        expect(parseToolCallJson(reply, tools)).toBeNull();
        expect(isBrokenToolCall(reply, tools)).toBeTrue();
        expect(stripEmptyFences(reply)).toBe("I'll verify the two slides you flagged look clean now.");
        expect(stripEmptyFences('<|DSML|tool_calls>   </|DSML|tool_calls>')).toBe('');
    });

    test('a filled DSML block still becomes a call', () => {
        const filled = '<｜｜DSML｜｜ calls>\n<｜｜DSML｜｜ invoke name="bash">\n<｜｜DSML｜｜ parameter name="command" string="true">ls</｜｜DSML｜｜ parameter>\n</｜｜DSML｜｜ invoke>\n</｜｜DSML｜｜ calls>';
        expect(parseToolCallJson(filled, tools)?.map(call => JSON.parse(call.function.arguments))).toEqual([{ command: 'ls' }]);
        expect(isBrokenToolCall(filled, tools)).toBeFalse();
    });
});

describe('commands announced as text', () => {
  const bash = [{ type: 'function', function: { name: 'bash', parameters: { type: 'object', properties: { command: { type: 'string' } } } } }];
  const screenshot = "Let's call: read slides skill, bash check env.\n\n== python-pptx =='; python3 -c 'import pptx; print(getattr(pptx,\"version\",\"installed\"))' 2>&1 | tail -2; echo '== libreoffice =='; which soffice libreoffice 2>&1 | head -3";

  test('catches an announced call followed by the command', () => {
    expect(describesShellCommand(screenshot, bash)).toBeTrue();
    expect(describesShellCommand('Let me check the Python version.\npython3 --version', bash)).toBeTrue();
    expect(describesShellCommand("I'll run the tests:\n```bash\nbun test\n```", bash)).toBeFalse();
  });

  test('leaves final answers, other tools and real calls alone', () => {
    expect(describesShellCommand('Done. To deploy later, run:\n```bash\nbun run build\n```', bash)).toBeFalse();
    expect(describesShellCommand(screenshot, [{ type: 'function', function: { name: 'read' } }])).toBeFalse();
    expect(describesShellCommand("Let me check.\n{\"tool_calls\":[{\"name\":\"bash\",\"arguments\":{\"command\":\"ls\"}}]}", bash)).toBeFalse();
    expect(describesShellCommand("Let's check the logs and summarise them for you.", bash)).toBeFalse();
  });
});
