import { describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { describesCommands, formatSummary, insideProject, runBenchTask, runTests, summarize, type TaskResult } from '../src/bench/agent-bench.ts';
import { BENCH_TASKS, type BenchTask } from '../src/bench/tasks.ts';

const task = (id: string) => BENCH_TASKS.find(entry => entry.id === id)!;

type Reply = { content?: string; calls?: Array<{ name: string; arguments: string | Record<string, unknown> }> } | { status: number; error: string };

function scripted(replies: Reply[]) {
  const requests: Array<Record<string, any>> = [];
  const fetch = async (_url: string, init?: RequestInit) => {
    requests.push(JSON.parse(String(init?.body)));
    const reply = replies.shift();
    if (!reply) throw new Error('no more replies');
    if ('status' in reply) return Response.json({ error: { message: reply.error } }, { status: reply.status });
    const tool_calls = reply.calls?.map((call, index) => ({
      id: `call_${requests.length}_${index}`,
      type: 'function',
      function: { name: call.name, arguments: typeof call.arguments === 'string' ? call.arguments : JSON.stringify(call.arguments) },
    }));
    return Response.json({ choices: [{ message: { role: 'assistant', content: reply.content ?? null, ...(tool_calls?.length ? { tool_calls } : {}) } }] });
  };
  return { fetch, requests };
}

function projectWith(files: Record<string, string>) {
  const root = mkdtempSync(join(tmpdir(), 'bench-task-'));
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), content);
  }
  return root;
}

const SOLUTIONS: Record<string, Record<string, string>> = {
  'fix-average': { 'calc.ts': 'export function average(values: number[]) {\n  return values.reduce((sum, value) => sum + value, 0) / values.length;\n}\n' },
  'implement-slugify': { 'slug.ts': "export function slugify(text: string): string {\n  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');\n}\n" },
  'rename-across-files': {
    'users.ts': "const USERS = [{ id: 1, name: 'Ada' }, { id: 2, name: 'Linus' }];\n\nexport function getUser(id: number) {\n  return USERS.find(user => user.id === id);\n}\n",
    'greeting.ts': "import { getUser } from './users.ts';\n\nexport function greet(id: number) {\n  const user = getUser(id);\n  return user ? `Hello, ${user.name}` : 'Hello, stranger';\n}\n",
  },
  'fix-pagination': { 'paginate.ts': 'export function paginate<T>(items: T[], page: number, size: number) {\n  const start = (page - 1) * size;\n  return items.slice(start, start + size);\n}\n\nexport function pageCount(total: number, size: number) {\n  return Math.ceil(total / size);\n}\n' },
};

describe('benchmark tasks', () => {
  for (const entry of BENCH_TASKS.filter((item): item is BenchTask & { check: { kind: 'tests' } } => item.check.kind === 'tests')) {
    test(`${entry.id} fails as given and passes with a correct fix`, () => {
      const broken = projectWith(entry.files);
      const fixed = projectWith({ ...entry.files, ...SOLUTIONS[entry.id] });
      try {
        expect(runTests(broken).passed).toBeFalse();
        expect(runTests(fixed).passed).toBeTrue();
      } finally {
        rmSync(broken, { recursive: true, force: true });
        rmSync(fixed, { recursive: true, force: true });
      }
    });
  }
});

describe('agent benchmark', () => {
  test('counts a task as solved when the model fixes it through tool calls', async () => {
    const model = scripted([
      { calls: [{ name: 'run_tests', arguments: {} }, { name: 'read_file', arguments: { path: 'calc.ts' } }] },
      { calls: [{ name: 'edit_file', arguments: { path: 'calc.ts', old_text: ' / values.length - 1', new_text: ' / values.length' } }] },
      { calls: [{ name: 'run_tests', arguments: '' }] },
      { content: 'Fixed the average.' },
    ]);
    const result = await runBenchTask(task('fix-average'), { baseUrl: 'http://gateway/v1/', model: 'deepseek-default', fetch: model.fetch });
    expect(result).toMatchObject({ solved: true, turns: 4, toolCalls: 4, badToolCalls: 0, textCommands: 0 });
    expect(model.requests[0]).toMatchObject({ model: 'deepseek-default', stream: false, tool_choice: 'auto' });
    expect(model.requests[0]!.tools.map((entry: { function: { name: string } }) => entry.function.name)).toEqual(['list_files', 'read_file', 'write_file', 'edit_file', 'run_tests']);
    expect(model.requests[1]!.messages.at(-1)).toMatchObject({ role: 'tool', name: 'read_file', content: expect.stringContaining('values.length - 1') });
    expect(new Set(model.requests.map(request => request.conversation_id)).size).toBe(1);
  });

  test('fails a model that writes commands as text instead of calling the tools', async () => {
    const model = scripted([{ content: 'Run this:\n```bash\nbun test\n```\nThen edit calc.ts.' }]);
    const result = await runBenchTask(task('fix-average'), { baseUrl: 'http://gateway/v1', model: 'qwen-chat', fetch: model.fetch });
    expect(result).toMatchObject({ solved: false, textCommands: 1, reason: 'the tests still fail' });
  });

  test('counts broken arguments, unknown tools and paths outside the project as bad tool calls', async () => {
    const model = scripted([
      { calls: [{ name: 'read_file', arguments: '{"path": calc.ts' }, { name: 'shell', arguments: { command: 'ls' } }, { name: 'read_file', arguments: { path: '../../etc/passwd' } }] },
      { content: 'I could not do it.' },
    ]);
    const result = await runBenchTask(task('fix-average'), { baseUrl: 'http://gateway/v1', model: 'm', fetch: model.fetch });
    expect(result).toMatchObject({ solved: false, toolCalls: 3, badToolCalls: 3 });
    expect(model.requests[1]!.messages.slice(-3).map((message: { content: string }) => message.content)).toEqual([
      'Error: the arguments are not a JSON object.',
      expect.stringContaining('Error: unknown tool shell'),
      'Error: give a path inside the project.',
    ]);
  });

  test('checks a question task against the final answer', async () => {
    const right = await runBenchTask(task('find-config-value'), { baseUrl: 'http://gateway/v1', model: 'm', fetch: scripted([{ calls: [{ name: 'read_file', arguments: { path: 'config/services/payments.json' } }] }, { content: '8421' }]).fetch });
    const wrong = await runBenchTask(task('find-config-value'), { baseUrl: 'http://gateway/v1', model: 'm', fetch: scripted([{ content: '8422' }]).fetch });
    expect(right.solved).toBeTrue();
    expect(wrong).toMatchObject({ solved: false, reason: 'the answer is wrong' });
  });

  test('requires every call site to be renamed, not only the tests to pass', async () => {
    const model = scripted([
      { calls: [{ name: 'edit_file', arguments: { path: 'users.ts', old_text: 'export function getUsr', new_text: 'export function getUser(id: number) {\n  return getUsr(id);\n}\n\nexport function getUsr' } }] },
      { content: 'Added getUser.' },
    ]);
    const result = await runBenchTask(task('rename-across-files'), { baseUrl: 'http://gateway/v1', model: 'm', fetch: model.fetch });
    expect(result.solved).toBeFalse();
    expect(result.reason).toStartWith('getUsr is still used');
  });

  test('stops on a gateway error and at the turn limit', async () => {
    const failing = await runBenchTask(task('fix-average'), { baseUrl: 'http://gateway/v1', model: 'm', fetch: scripted([{ status: 503, error: 'All DeepSeek accounts are cooling down' }]).fetch });
    expect(failing).toMatchObject({ solved: false, turns: 1, reason: 'gateway error: All DeepSeek accounts are cooling down' });
    const looping = await runBenchTask(task('fix-average'), { baseUrl: 'http://gateway/v1', model: 'm', maxTurns: 2, fetch: scripted([{ calls: [{ name: 'list_files', arguments: {} }] }, { calls: [{ name: 'list_files', arguments: {} }] }]).fetch });
    expect(looping).toMatchObject({ solved: false, turns: 2, reason: 'turn limit reached' });
  });

  test('keeps file tools inside the project folder', () => {
    expect(insideProject('/tmp/project', 'src/a.ts')).toBe('/tmp/project/src/a.ts');
    expect(insideProject('/tmp/project', '../other/a.ts')).toBeUndefined();
    expect(insideProject('/tmp/project', '/etc/passwd')).toBeUndefined();
    expect(insideProject('/tmp/project', '/tmp/project-evil/a.ts')).toBeUndefined();
    expect(insideProject('/tmp/project', '')).toBeUndefined();
  });

  test('recognises commands written as text', () => {
    expect(describesCommands('```bash\nbun test\n```')).toBeTrue();
    expect(describesCommands('Now call run_tests() to check.')).toBeTrue();
    expect(describesCommands('Fixed: the average no longer subtracts one.')).toBeFalse();
  });

  test('ranks models by solved tasks, then by speed', () => {
    const result = (model: string, solved: boolean, seconds: number): TaskResult => ({ task: 't', model, solved, turns: 3, toolCalls: 3, badToolCalls: 0, textCommands: solved ? 0 : 1, seconds });
    const summary = summarize([result('slow', true, 30), result('slow', true, 40), result('fast', true, 10), result('fast', false, 12), result('best', true, 20), result('best', true, 22)]);
    expect(summary.map(entry => [entry.model, entry.solved, entry.medianSeconds])).toEqual([['best', 2, 21], ['slow', 2, 35], ['fast', 1, 11]]);
    expect(formatSummary(summary).split('\n')[0]).toBe('model  solved  median time  avg turns  bad tool calls  commands as text');
  });
});
