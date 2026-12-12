import { DECK_BRIEF, deckFailures } from './deck.ts';
import { largeProjectFiles } from './large-project.ts';
import { RESEARCH_WEB, researchFailures, type WebPage } from './web.ts';

type BenchCheck =
  | { kind: 'tests'; forbidden?: Array<{ pattern: RegExp; reason: string }> }
  | { kind: 'answer'; pattern: RegExp }
  | { kind: 'rubric'; failures: (root: string) => string[] };

export interface BenchTask {
  id: string;
  title: string;
  prompt: string;
  files: Record<string, string>;
  check: BenchCheck;
  web?: WebPage[];
  maxTurns?: number;
}

export const TEST_FILE = 'check.test.ts';

export const BENCH_TASKS: BenchTask[] = [
  {
    id: 'fix-average',
    title: 'Fix a failing test',
    prompt: 'The tests fail. Find the bug in the source, fix it and make the tests pass.',
    files: {
      'calc.ts': 'export function average(values: number[]) {\n  return values.reduce((sum, value) => sum + value, 0) / values.length - 1;\n}\n',
      [TEST_FILE]: "import { expect, test } from 'bun:test';\nimport { average } from './calc.ts';\n\ntest('average', () => {\n  expect(average([2, 4, 6])).toBe(4);\n  expect(average([10])).toBe(10);\n});\n",
    },
    check: { kind: 'tests' },
  },
  {
    id: 'implement-slugify',
    title: 'Implement a function from its tests',
    prompt: 'slug.ts has an unfinished slugify function. Implement it so the tests pass.',
    files: {
      'slug.ts': "export function slugify(text: string): string {\n  throw new Error('not implemented');\n}\n",
      [TEST_FILE]: "import { expect, test } from 'bun:test';\nimport { slugify } from './slug.ts';\n\ntest('slugify', () => {\n  expect(slugify('Hello, World!')).toBe('hello-world');\n  expect(slugify('  Multiple   spaces here ')).toBe('multiple-spaces-here');\n  expect(slugify('Already-slugged')).toBe('already-slugged');\n  expect(slugify('Version 2.0 -- final')).toBe('version-2-0-final');\n});\n",
    },
    check: { kind: 'tests' },
  },
  {
    id: 'rename-across-files',
    title: 'Rename a function across files',
    prompt: 'Rename the function getUsr to getUser everywhere in the project, including every call site, and keep the tests passing.',
    files: {
      'users.ts': "const USERS = [{ id: 1, name: 'Ada' }, { id: 2, name: 'Linus' }];\n\nexport function getUsr(id: number) {\n  return USERS.find(user => user.id === id);\n}\n",
      'greeting.ts': "import { getUsr } from './users.ts';\n\nexport function greet(id: number) {\n  const user = getUsr(id);\n  return user ? `Hello, ${user.name}` : 'Hello, stranger';\n}\n",
      [TEST_FILE]: "import { expect, test } from 'bun:test';\nimport * as users from './users.ts';\nimport { greet } from './greeting.ts';\n\ntest('getUser', () => {\n  expect((users as Record<string, unknown>).getUser).toBeFunction();\n  expect(greet(1)).toBe('Hello, Ada');\n  expect(greet(3)).toBe('Hello, stranger');\n});\n",
    },
    check: { kind: 'tests', forbidden: [{ pattern: /\bgetUsr\b/, reason: 'getUsr is still used' }] },
  },
  {
    id: 'fix-pagination',
    title: 'Fix pagination bugs',
    prompt: 'Pagination returns the wrong items. Find the bug, fix it and make the tests pass.',
    files: {
      'paginate.ts': "export function paginate<T>(items: T[], page: number, size: number) {\n  const start = page * size;\n  return items.slice(start, start + size + 1);\n}\n\nexport function pageCount(total: number, size: number) {\n  return Math.floor(total / size);\n}\n",
      [TEST_FILE]: "import { expect, test } from 'bun:test';\nimport { pageCount, paginate } from './paginate.ts';\n\nconst items = [1, 2, 3, 4, 5, 6, 7];\n\ntest('pages start at 1', () => {\n  expect(paginate(items, 1, 3)).toEqual([1, 2, 3]);\n  expect(paginate(items, 3, 3)).toEqual([7]);\n});\n\ntest('page count rounds up', () => {\n  expect(pageCount(7, 3)).toBe(3);\n  expect(pageCount(6, 3)).toBe(2);\n});\n",
    },
    check: { kind: 'tests' },
  },
  {
    id: 'find-config-value',
    title: 'Answer a question from the project files',
    prompt: 'Which port does the payments service listen on in production? Look it up in the project files and answer with just the number.',
    files: {
      'README.md': '# Shop\n\nServices are configured under config/.\n',
      'config/defaults.json': '{\n  "port": 3000,\n  "logLevel": "info"\n}\n',
      'config/services/orders.json': '{\n  "name": "orders",\n  "environments": { "production": { "port": 7310 }, "staging": { "port": 7311 } }\n}\n',
      'config/services/payments.json': '{\n  "name": "payments",\n  "environments": { "staging": { "port": 8422 }, "production": { "port": 8421 } }\n}\n',
    },
    check: { kind: 'answer', pattern: /\b8421\b/ },
  },
  {
    id: 'fix-large-project',
    title: 'Fix three bugs in a large project',
    prompt: 'This shop project has failing invoice tests. The bugs are somewhere in the code under src/, not in the tests. Find every cause, fix them without changing the tests, and make all tests pass.',
    files: largeProjectFiles(),
    check: { kind: 'tests' },
    maxTurns: 30,
  },
  {
    id: 'design-deck',
    title: 'Design a slide deck from a brief',
    prompt: 'You are the lead UI/UX designer. Read brief.md and build the investor deck it asks for as one self-contained slides.html. Follow every requirement in the brief.',
    files: { 'brief.md': DECK_BRIEF },
    check: { kind: 'rubric', failures: deckFailures },
    maxTurns: 20,
  },
  {
    id: 'web-research',
    title: 'Research a fix on the web and apply it',
    prompt: 'Our app pins quiverdb in package.json. Search the web for the quiverdb release that actually fixes the data corruption bug CVE-2031-1180, then set the dependency to that exact version. Check the official sources, not only search snippets.',
    files: { 'package.json': '{\n  "name": "ledger-app",\n  "private": true,\n  "dependencies": {\n    "quiverdb": "4.1.3",\n    "zod": "3.23.8"\n  }\n}\n' },
    check: { kind: 'rubric', failures: researchFailures },
    web: RESEARCH_WEB,
  },
];
