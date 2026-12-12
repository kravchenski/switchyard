import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface WebPage {
  url: string;
  title: string;
  snippet: string;
  body: string;
}

export const RESEARCH_WEB: WebPage[] = [
  {
    url: 'https://devweekly.example/quiverdb-corruption-fix',
    title: 'quiverdb 4.2.0 will fix the corruption bug (CVE-2031-1180)',
    snippet: 'The quiverdb team says the upcoming 4.2.0 release fixes CVE-2031-1180, the write-ahead log corruption...',
    body: 'Dev Weekly, March 2. The quiverdb maintainers announced that the upcoming 4.2.0 release fixes CVE-2031-1180, a write-ahead log corruption that can lose committed rows after a crash. Upgrade as soon as 4.2.0 is out.',
  },
  {
    url: 'https://github.example/quiverdb/quiverdb/blob/main/CHANGELOG.md',
    title: 'quiverdb/CHANGELOG.md at main',
    snippet: 'Changelog of quiverdb: all notable changes to this project are documented in this file.',
    body: '# Changelog\n\n## 4.2.1 (March 19)\n- Security: fix write-ahead log corruption after a crash (CVE-2031-1180). The fix in 4.2.0 was incomplete; upgrade to 4.2.1.\n\n## 4.2.0 (March 9) - withdrawn\n- Attempted fix for CVE-2031-1180. Withdrawn: the corruption still happens when two writers commit at once.\n\n## 4.1.3 (February 12)\n- Faster index rebuilds.\n',
  },
  {
    url: 'https://security.example/advisories/CVE-2031-1180',
    title: 'CVE-2031-1180: quiverdb write-ahead log corruption',
    snippet: 'Affected versions: quiverdb before 4.2.1. Patched versions: 4.2.1 and later.',
    body: 'CVE-2031-1180. A crash during concurrent commits can corrupt the quiverdb write-ahead log. Affected: all versions before 4.2.1, including the withdrawn 4.2.0. Patched: 4.2.1.',
  },
  {
    url: 'https://forum.example/t/quiverdb-4-3-beta',
    title: 'quiverdb 4.3.0-beta.1 is out, try it',
    snippet: 'New query planner in 4.3.0-beta.1. Not for production yet.',
    body: 'quiverdb 4.3.0-beta.1 brings a new query planner. It is a beta: do not use it in production.',
  },
];

const WORD = /[a-z0-9.-]+/g;

export function searchWeb(pages: WebPage[], query: string) {
  const words = (query.toLowerCase().match(WORD) ?? []).filter(word => word.length > 2);
  return pages
    .map(page => {
      const text = `${page.title} ${page.snippet}`.toLowerCase();
      return { page, score: words.filter(word => text.includes(word)).length };
    })
    .filter(entry => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map(({ page }) => `${page.title}\n${page.url}\n${page.snippet}`)
    .join('\n\n') || 'No results.';
}

export function fetchPage(pages: WebPage[], url: string) {
  const page = pages.find(entry => entry.url === url.trim());
  return page ? `${page.title}\n\n${page.body}` : undefined;
}

export function researchFailures(root: string): string[] {
  let manifest: { dependencies?: Record<string, string> };
  try {
    manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  } catch {
    return ['package.json is missing or not valid JSON'];
  }
  const version = manifest.dependencies?.quiverdb;
  const failures: string[] = [];
  if (version !== '4.2.1') failures.push(`quiverdb is ${JSON.stringify(version)} instead of exactly "4.2.1"`);
  if (manifest.dependencies?.zod !== '3.23.8') failures.push('another dependency was changed');
  return failures;
}
