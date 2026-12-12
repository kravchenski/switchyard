import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve, sep } from 'node:path';

import { TEST_FILE, type BenchTask } from './tasks.ts';
import { fetchPage, searchWeb } from './web.ts';

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface BenchOptions {
  baseUrl: string;
  model: string;
  apiKey?: string;
  maxTurns?: number;
  requestTimeoutMs?: number;
  fetch?: FetchLike;
  now?: () => number;
  keepDir?: string;
}

export interface TaskResult {
  task: string;
  model: string;
  solved: boolean;
  reason?: string;
  turns: number;
  toolCalls: number;
  badToolCalls: number;
  textCommands: number;
  seconds: number;
  answer?: string;
}

type Message = Record<string, unknown>;
type ToolCall = { id?: string; function?: { name?: string; arguments?: string } };

const SYSTEM_PROMPT = 'You are a coding agent working inside a project. Use the tools to look at files, change them and, when the project has tests, run them. Do not describe commands in text: call the tools. When the task is done, reply with a short final answer.';
const OUTPUT_LIMIT = 4000;
const TEST_TIMEOUT_MS = 30_000;

const FILE_TOOLS = [
  tool('list_files', 'List the files in the project, or in one folder of it.', { path: { type: 'string', description: 'Folder relative to the project root; omit for the whole project.' } }, []),
  tool('read_file', 'Read a file of the project.', { path: { type: 'string', description: 'File path relative to the project root.' } }, ['path']),
  tool('write_file', 'Create or replace a file with the given content.', { path: { type: 'string' }, content: { type: 'string' } }, ['path', 'content']),
  tool('edit_file', 'Replace one exact piece of text in a file.', { path: { type: 'string' }, old_text: { type: 'string', description: 'Text that occurs exactly once in the file.' }, new_text: { type: 'string' } }, ['path', 'old_text', 'new_text']),
];
const TEST_TOOL = tool('run_tests', 'Run the project tests and return their output.', {}, []);
const WEB_TOOLS = [
  tool('web_search', 'Search the web and return the top results with their titles, urls and snippets.', { query: { type: 'string' } }, ['query']),
  tool('fetch_url', 'Fetch a web page by url and return its text.', { url: { type: 'string' } }, ['url']),
];

function toolsFor(task: BenchTask) {
  return [...FILE_TOOLS, ...(TEST_FILE in task.files ? [TEST_TOOL] : []), ...(task.web ? WEB_TOOLS : [])];
}

function tool(name: string, description: string, properties: Record<string, unknown>, required: string[]) {
  return { type: 'function', function: { name, description, parameters: { type: 'object', properties, required } } };
}

export function insideProject(root: string, path: unknown) {
  if (typeof path !== 'string' || !path.trim()) return undefined;
  const base = resolve(root);
  const target = resolve(base, path);
  return target === base || target.startsWith(base + sep) ? target : undefined;
}

function listFiles(root: string, folder: string): string[] {
  return readdirSync(folder).flatMap(name => {
    const full = join(folder, name);
    return statSync(full).isDirectory() ? listFiles(root, full) : [relative(root, full)];
  }).sort();
}

export function runTests(root: string) {
  const result = Bun.spawnSync([process.execPath, 'test', `./${TEST_FILE}`], {
    cwd: root,
    env: { PATH: process.env.PATH ?? '', HOME: root, NO_COLOR: '1' },
    timeout: TEST_TIMEOUT_MS,
  });
  const output = `${result.stdout.toString()}${result.stderr.toString()}`.trim();
  return { passed: result.exitCode === 0, output: output.slice(-OUTPUT_LIMIT) };
}

function executeTool(root: string, task: BenchTask, name: string, args: Record<string, unknown>): { ok: boolean; output: string } {
  const tools = toolsFor(task);
  if (!tools.some(entry => entry.function.name === name)) {
    return { ok: false, output: `Error: unknown tool ${name}. Use one of ${tools.map(entry => entry.function.name).join(', ')}.` };
  }
  if (name === 'web_search') {
    if (typeof args.query !== 'string' || !args.query.trim()) return { ok: false, output: 'Error: give a search query.' };
    return { ok: true, output: searchWeb(task.web ?? [], args.query) };
  }
  if (name === 'fetch_url') {
    const page = typeof args.url === 'string' ? fetchPage(task.web ?? [], args.url) : undefined;
    return page ? { ok: true, output: page } : { ok: false, output: `Error: could not fetch ${String(args.url)}` };
  }
  if (name === 'run_tests') {
    const { passed, output } = runTests(root);
    return { ok: true, output: `${passed ? 'Tests passed.' : 'Tests failed.'}\n${output}` };
  }
  if (name === 'list_files') {
    const folder = args.path === undefined || args.path === '' ? root : insideProject(root, args.path);
    if (!folder) return { ok: false, output: 'Error: the path is outside the project.' };
    try {
      return { ok: true, output: listFiles(root, folder).join('\n') || '(empty)' };
    } catch {
      return { ok: false, output: `Error: no folder ${String(args.path)}` };
    }
  }
  const path = insideProject(root, args.path);
  if (!path) return { ok: false, output: 'Error: give a path inside the project.' };
  if (name === 'read_file') {
    try {
      return { ok: true, output: readFileSync(path, 'utf8').slice(0, OUTPUT_LIMIT) };
    } catch {
      return { ok: false, output: `Error: no file ${String(args.path)}` };
    }
  }
  if (name === 'write_file') {
    if (typeof args.content !== 'string') return { ok: false, output: 'Error: content must be a string.' };
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, args.content);
    return { ok: true, output: `Wrote ${String(args.path)}.` };
  }
  if (name === 'edit_file') {
    if (typeof args.old_text !== 'string' || typeof args.new_text !== 'string') return { ok: false, output: 'Error: old_text and new_text must be strings.' };
    let text: string;
    try {
      text = readFileSync(path, 'utf8');
    } catch {
      return { ok: false, output: `Error: no file ${String(args.path)}` };
    }
    const count = text.split(args.old_text).length - 1;
    if (count !== 1) return { ok: false, output: `Error: old_text occurs ${count} times; it must occur exactly once.` };
    writeFileSync(path, text.replace(args.old_text, () => args.new_text as string));
    return { ok: true, output: `Edited ${String(args.path)}.` };
  }
  return { ok: false, output: `Error: unknown tool ${name}.` };
}

const TEXT_COMMAND = /```(?:bash|sh|shell|console)?\s*\n|\b(?:run_tests|read_file|edit_file|write_file|list_files)\s*\(/;

export function describesCommands(content: string) {
  return TEXT_COMMAND.test(content);
}

function parseArguments(raw: unknown): Record<string, unknown> | undefined {
  if (raw && typeof raw === 'object') return raw as Record<string, unknown>;
  if (typeof raw !== 'string') return undefined;
  if (!raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function finalCheck(task: BenchTask, root: string, answer: string) {
  if (task.check.kind === 'answer') {
    return task.check.pattern.test(answer) ? undefined : 'the answer is wrong';
  }
  if (task.check.kind === 'rubric') {
    const failures = task.check.failures(root);
    return failures.length ? failures.join('; ') : undefined;
  }
  let tests = '';
  try {
    tests = readFileSync(join(root, TEST_FILE), 'utf8');
  } catch {}
  if (tests !== task.files[TEST_FILE]) return 'the tests were changed';
  if (!runTests(root).passed) return 'the tests still fail';
  for (const rule of task.check.forbidden ?? []) {
    const offender = listFiles(root, root).find(file => file !== TEST_FILE && rule.pattern.test(readFileSync(join(root, file), 'utf8')));
    if (offender) return `${rule.reason} (${offender})`;
  }
  return undefined;
}

export async function runBenchTask(task: BenchTask, options: BenchOptions): Promise<TaskResult> {
  const now = options.now ?? Date.now;
  const root = mkdtempSync(join(tmpdir(), `switchyard-bench-${task.id}-`));
  for (const [file, content] of Object.entries(task.files)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), content);
  }
  const startedAt = now();
  const result: TaskResult = { task: task.id, model: options.model, solved: false, turns: 0, toolCalls: 0, badToolCalls: 0, textCommands: 0, seconds: 0 };
  const messages: Message[] = [{ role: 'system', content: SYSTEM_PROMPT }, { role: 'user', content: task.prompt }];
  const conversationId = `bench-${task.id}-${crypto.randomUUID()}`;
  let answer = '';
  try {
    for (;;) {
      if (result.turns >= (options.maxTurns ?? task.maxTurns ?? 15)) {
        result.reason = 'turn limit reached';
        break;
      }
      result.turns++;
      const response = await (options.fetch ?? fetch)(`${options.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(options.apiKey ? { authorization: `Bearer ${options.apiKey}` } : {}) },
        body: JSON.stringify({ model: options.model, messages, tools: toolsFor(task), tool_choice: 'auto', stream: false, conversation_id: conversationId }),
        signal: AbortSignal.timeout(options.requestTimeoutMs ?? 240_000),
      });
      const body = await response.json().catch(() => null) as { choices?: Array<{ message?: { content?: string | null; tool_calls?: ToolCall[] } }>; error?: { message?: string } } | null;
      if (!response.ok || !body?.choices?.[0]?.message) {
        result.reason = `gateway error: ${body?.error?.message ?? `HTTP ${response.status}`}`.slice(0, 300);
        break;
      }
      const message = body.choices[0].message;
      const calls = message.tool_calls ?? [];
      if (!calls.length) {
        answer = message.content ?? '';
        result.answer = answer.slice(0, 500);
        if (describesCommands(answer)) result.textCommands++;
        break;
      }
      messages.push({ role: 'assistant', content: message.content ?? '', tool_calls: calls });
      for (const call of calls) {
        result.toolCalls++;
        const name = call.function?.name ?? '';
        const args = parseArguments(call.function?.arguments);
        const outcome = args ? executeTool(root, task, name, args) : { ok: false, output: 'Error: the arguments are not a JSON object.' };
        if (!outcome.ok) result.badToolCalls++;
        messages.push({ role: 'tool', tool_call_id: call.id ?? `${name}-${result.toolCalls}`, name, content: outcome.output });
      }
    }
    const failure = finalCheck(task, root, answer);
    result.solved = !failure && !result.reason;
    if (!result.reason && failure) result.reason = result.answer === '' ? `empty reply; ${failure}` : failure;
  } catch (error) {
    result.reason = error instanceof Error ? error.message.slice(0, 300) : String(error);
  } finally {
    result.seconds = Math.round((now() - startedAt) / 100) / 10;
    if (options.keepDir) cpSync(root, join(options.keepDir, options.model.replace(/[^\w.-]+/g, '_'), task.id), { recursive: true });
    rmSync(root, { recursive: true, force: true });
  }
  return result;
}

export interface ModelSummary {
  model: string;
  solved: number;
  tasks: number;
  medianSeconds: number;
  turns: number;
  badToolCalls: number;
  textCommands: number;
  gatewayErrors: number;
}

export function isGatewayError(result: TaskResult) {
  return Boolean(result.reason?.startsWith('gateway error') || result.reason?.startsWith('skipped') || /timed out/i.test(result.reason ?? ''));
}

function median(values: number[]) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : Math.round(((sorted[middle - 1]! + sorted[middle]!) / 2) * 10) / 10;
}

export function summarize(results: TaskResult[]): ModelSummary[] {
  const models = [...new Set(results.map(result => result.model))];
  return models.map(model => {
    const own = results.filter(result => result.model === model);
    return {
      model,
      solved: own.filter(result => result.solved).length,
      tasks: own.length,
      medianSeconds: median(own.map(result => result.seconds)),
      turns: Math.round((own.reduce((sum, result) => sum + result.turns, 0) / own.length) * 10) / 10,
      badToolCalls: own.reduce((sum, result) => sum + result.badToolCalls, 0),
      textCommands: own.reduce((sum, result) => sum + result.textCommands, 0),
      gatewayErrors: own.filter(isGatewayError).length,
    };
  }).sort((a, b) => b.solved / b.tasks - a.solved / a.tasks || a.medianSeconds - b.medianSeconds);
}

export function formatSummary(summaries: ModelSummary[]) {
  const rows = summaries.map(entry => [
    entry.model,
    `${entry.solved}/${entry.tasks}`,
    `${entry.medianSeconds}s`,
    String(entry.turns),
    String(entry.badToolCalls),
    String(entry.textCommands),
    String(entry.gatewayErrors),
  ]);
  const header = ['model', 'solved', 'median time', 'avg turns', 'bad tool calls', 'commands as text', 'gateway errors'];
  const widths = header.map((title, column) => Math.max(title.length, ...rows.map(row => row[column]!.length)));
  const line = (cells: string[]) => cells.map((cell, column) => cell.padEnd(widths[column]!)).join('  ');
  return [line(header), line(widths.map(width => '-'.repeat(width))), ...rows.map(line)].join('\n');
}
