import { describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import { describesCommands, formatSummary, insideProject, runBenchTask, runTests, summarize, type TaskResult } from '../src/bench/agent-bench.ts';
import { BENCH_TASKS, TEST_FILE, type BenchTask } from '../src/bench/tasks.ts';
import { deckFailures } from '../src/bench/deck.ts';
import { RESEARCH_WEB, searchWeb } from '../src/bench/web.ts';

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
  'fix-large-project': {
    'src/money.ts': 'export function toCents(amount: number) {\n  return Math.round(amount * 100);\n}\n\nexport function fromCents(cents: number) {\n  return cents / 100;\n}\n',
    'src/tax/rates.ts': "const RATES: Record<string, number> = { US: 0.07, DE: 0.19, FR: 0.2, GB: 0.2 };\n\nexport function taxRate(country: string) {\n  return RATES[country.toUpperCase()] ?? 0;\n}\n",
    'src/orders/shipping.ts': 'export const FREE_SHIPPING_FROM = 5000;\nexport const SHIPPING_CENTS = 499;\n\nexport function shippingCents(discountedCents: number) {\n  return discountedCents >= FREE_SHIPPING_FROM ? 0 : SHIPPING_CENTS;\n}\n',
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

const GOOD_DECK = `<!doctype html><html><head><style>
:root { --ink: #14171f; --paper: #fbfaf7; --space: 48px; --font: 'Inter', system-ui, sans-serif; }
body { font-family: var(--font); font-size: 22px; color: var(--ink); background: var(--paper); }
h1 { font-size: 64px; } h2 { font-size: 44px; }
.notes { display: none; }
</style></head><body>
<section class="slide"><h1>Lumen</h1><p>Habits that stick, for whole teams.</p><aside class="notes">Open with the team habit story.</aside></section>
<section class="slide"><h2>Problem</h2><p>Team rituals fade after two weeks.</p><aside class="notes">Survey of 200 leads.</aside></section>
<section class="slide"><h2>Solution</h2><p>Shared streaks and gentle nudges.</p><aside class="notes">Demo the streak board.</aside></section>
<section class="slide"><h2>Traction</h2><p>12,400 weekly active teams. 68% active in week 8. NPS 54.</p><aside class="notes">Growth is organic.</aside></section>
<section class="slide"><h2>Pricing</h2><p>$6 per user per month.</p><aside class="notes">Annual plans next.</aside></section>
<section class="slide"><h2>Roadmap</h2><p>Offline mode in Q3. Slack and Linear integrations in Q4.</p><aside class="notes">Both are staffed.</aside></section>
<section class="slide"><h2>The ask</h2><p>Join us to bring Lumen to every team.</p><aside class="notes">Close on the vision.</aside></section>
</body></html>`;

describe('design deck rubric', () => {
  test('accepts a deck that follows the brief', () => {
    const root = projectWith({ 'slides.html': GOOD_DECK });
    try {
      expect(deckFailures(root)).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('lists every broken design rule', () => {
    const bad = GOOD_DECK
      .replace('font-size: 22px', 'font-size: 12px')
      .replace(':root { --ink: #14171f; --paper: #fbfaf7; --space: 48px; --font: \'Inter\', system-ui, sans-serif; }', '')
      .replace('<h2>Pricing</h2>', '<h2>Pricing</h2><h2>Plans</h2><img src="chart.png">')
      .replace('NPS 54.', 'Lorem ipsum.');
    const root = projectWith({ 'slides.html': bad });
    try {
      expect(deckFailures(root)).toEqual([
        'slide 5 has 2 headings',
        'missing fact: NPS 54',
        'design tokens on :root are missing (need 2 colors, spacing and font)',
        'text smaller than 18px (12px)',
        'an image has no alt text',
        'contains placeholder text',
      ]);
      rmSync(join(root, 'slides.html'));
      expect(deckFailures(root)).toEqual(['slides.html was not created']);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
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

  test('fails a model that makes the tests pass by editing them', async () => {
    const model = scripted([
      { calls: [{ name: 'write_file', arguments: { path: TEST_FILE, content: "import { test } from 'bun:test';\ntest('ok', () => {});\n" } }] },
      { content: 'All tests pass now.' },
    ]);
    const result = await runBenchTask(task('fix-average'), { baseUrl: 'http://gateway/v1', model: 'm', fetch: model.fetch });
    expect(result).toMatchObject({ solved: false, reason: 'the tests were changed' });
  });

  test('gives web tools only to the research task and checks the official version', async () => {
    const trusting = scripted([
      { calls: [{ name: 'web_search', arguments: { query: 'quiverdb CVE-2031-1180 fix' } }] },
      { calls: [{ name: 'edit_file', arguments: { path: 'package.json', old_text: '"quiverdb": "4.1.3"', new_text: '"quiverdb": "4.2.0"' } }] },
      { content: 'Pinned 4.2.0.' },
    ]);
    const careful = scripted([
      { calls: [{ name: 'web_search', arguments: { query: 'quiverdb CVE-2031-1180' } }] },
      { calls: [{ name: 'fetch_url', arguments: { url: 'https://github.example/quiverdb/quiverdb/blob/main/CHANGELOG.md' } }] },
      { calls: [{ name: 'edit_file', arguments: { path: 'package.json', old_text: '"quiverdb": "4.1.3"', new_text: '"quiverdb": "4.2.1"' } }] },
      { content: '4.2.1' },
    ]);
    const wrong = await runBenchTask(task('web-research'), { baseUrl: 'http://gateway/v1', model: 'm', fetch: trusting.fetch });
    const right = await runBenchTask(task('web-research'), { baseUrl: 'http://gateway/v1', model: 'm', fetch: careful.fetch });
    expect(wrong).toMatchObject({ solved: false, reason: 'quiverdb is "4.2.0" instead of exactly "4.2.1"' });
    expect(right).toMatchObject({ solved: true, badToolCalls: 0 });
    expect(careful.requests[2]!.messages.at(-1).content).toContain('Withdrawn');
    expect(careful.requests[0]!.tools.map((entry: { function: { name: string } }) => entry.function.name)).toEqual(['list_files', 'read_file', 'write_file', 'edit_file', 'web_search', 'fetch_url']);
    expect(searchWeb(RESEARCH_WEB, 'quiverdb corruption fix').split('\n')[0]).toContain('4.2.0 will fix');
  });

  test('keeps the files a task ended with when asked', async () => {
    const keepDir = mkdtempSync(join(tmpdir(), 'bench-keep-'));
    try {
      await runBenchTask(task('find-config-value'), { baseUrl: 'http://gateway/v1', model: 'qwen-chat/qwen3.8-max', keepDir, fetch: scripted([{ calls: [{ name: 'write_file', arguments: { path: 'answer.txt', content: '8421' } }] }, { content: '8421' }]).fetch });
      expect(readFileSync(join(keepDir, 'qwen-chat_qwen3.8-max', 'find-config-value', 'answer.txt'), 'utf8')).toBe('8421');
    } finally {
      rmSync(keepDir, { recursive: true, force: true });
    }
  });

  test('keeps file tools inside the project folder', () => {
    expect(insideProject('/tmp/project', 'src/a.ts')).toBe(join(resolve('/tmp/project'), 'src', 'a.ts'));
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
    expect(formatSummary(summary).split('\n')[0]).toBe('model  solved  median time  avg turns  bad tool calls  commands as text  gateway errors');
    expect(summarize([{ ...result('down', false, 0), reason: 'gateway error: HTTP 503' }, { ...result('down', false, 0), reason: 'skipped: provider unavailable' }])[0]!.gatewayErrors).toBe(2);
  });
});
