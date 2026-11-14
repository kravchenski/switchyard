import { writeFileSync } from 'node:fs';

import { formatSummary, isGatewayError, runBenchTask, summarize, type TaskResult } from '../src/bench/agent-bench.ts';
import { BENCH_TASKS } from '../src/bench/tasks.ts';

const HELP = `Measure how well each model works as a coding agent through the gateway.

Usage:
  bun run bench:agents -- --models auto,deepseek-default,qwen-chat

Options:
  --models <ids>      Comma-separated model ids from /v1/models (default: auto)
  --tasks <ids>       Comma-separated task ids (default: all): ${BENCH_TASKS.map(task => task.id).join(', ')}
  --runs <n>          Runs of every task per model (default: 1)
  --base-url <url>    Gateway Chat Completions endpoint (default: http://127.0.0.1:3260/v1)
  --api-key <key>     Gateway key (default: GATEWAY_API_KEY)
  --max-turns <n>     Model turns per task before giving up (default: 15, more for the large tasks)
  --json <file>       Also write every result as JSON
  --keep <dir>        Keep the files each task ended with in <dir>/<model>/<task>

After two gateway errors in a row the remaining tasks of that model are skipped.
Each task runs in a fresh temporary folder. The model gets file tools and run_tests, no shell,
but run_tests executes the code it writes, so run the benchmark where that is acceptable.
web-research uses a simulated offline web, so results do not depend on live search.`;

function option(args: string[], name: string) {
  const index = args.indexOf(name);
  if (index < 0) return undefined;
  const value = args[index + 1];
  if (!value || value.startsWith('--')) throw new Error(`${name} needs a value`);
  return value;
}

function count(value: string | undefined, name: string, fallback: number) {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) throw new Error(`${name} must be a positive whole number`);
  return parsed;
}

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
  console.log(HELP);
  process.exit(0);
}

try {
  const models = (option(args, '--models') ?? 'auto').split(',').map(model => model.trim()).filter(Boolean);
  const wanted = option(args, '--tasks')?.split(',').map(id => id.trim()).filter(Boolean);
  const unknown = wanted?.filter(id => !BENCH_TASKS.some(task => task.id === id)) ?? [];
  if (unknown.length) throw new Error(`Unknown task: ${unknown.join(', ')}`);
  const tasks = wanted ? BENCH_TASKS.filter(task => wanted.includes(task.id)) : BENCH_TASKS;
  const runs = count(option(args, '--runs'), '--runs', 1);
  const maxTurnsOption = option(args, '--max-turns');
  const maxTurns = maxTurnsOption === undefined ? undefined : count(maxTurnsOption, '--max-turns', 15);
  const baseUrl = option(args, '--base-url') ?? 'http://127.0.0.1:3260/v1';
  const apiKey = option(args, '--api-key') ?? process.env.GATEWAY_API_KEY;
  const keepDir = option(args, '--keep');
  const results: TaskResult[] = [];
  for (const model of models) {
    let failedInARow = 0;
    for (let run = 0; run < runs; run++) {
      for (const task of tasks) {
        const result: TaskResult = failedInARow >= 2
          ? { task: task.id, model, solved: false, reason: 'skipped: provider unavailable', turns: 0, toolCalls: 0, badToolCalls: 0, textCommands: 0, seconds: 0 }
          : await runBenchTask(task, { baseUrl, model, apiKey, maxTurns, keepDir });
        failedInARow = isGatewayError(result) ? failedInARow + 1 : 0;
        results.push(result);
        const status = result.solved ? 'solved' : `failed: ${result.reason}`;
        console.log(`${model.padEnd(32)} ${task.id.padEnd(20)} ${String(result.seconds).padStart(6)}s  ${result.turns} turns  ${status}`);
      }
    }
  }
  console.log(`\n${formatSummary(summarize(results))}`);
  const json = option(args, '--json');
  if (json) writeFileSync(json, `${JSON.stringify({ baseUrl, runs, results, summary: summarize(results) }, null, 2)}\n`);
  process.exit(results.every(result => result.solved) ? 0 : 1);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(2);
}
