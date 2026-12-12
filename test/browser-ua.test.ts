import { describe, expect, test } from 'bun:test';
import { browserHeaders } from '../src/platform/browserUa.ts';

describe('browser request headers', () => {
  test('look like Chrome with the same major version in sec-ch-ua and the user agent', () => {
    const headers = browserHeaders();
    const major = /Chrome\/(\d+)\./.exec(headers['user-agent']!)?.[1];
    expect(major).toBeDefined();
    expect(headers['sec-ch-ua']).toContain(`"Google Chrome";v="${major}"`);
    expect(headers['sec-fetch-mode']).toBe('cors');
    expect(headers['sec-fetch-site']).toBe('same-origin');
    expect(headers['sec-ch-ua-mobile']).toBe('?0');
    expect(headers.accept).toContain('application/json');
  });
});
