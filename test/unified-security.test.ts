import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, test } from 'bun:test';

let app: { fetch: (request: Request) => Response | Promise<Response> };

let key = '';

beforeAll(async () => {
    key = process.env.GATEWAY_API_KEY ||= 'test-key';
  process.env.DATA_DIR ||= mkdtempSync(join(tmpdir(), 'gateway-test-'));
    ({ app } = await import('../src/unified/server.ts'));
});

const chat = (headers: Record<string, string>, body: BodyInit) =>
    app.fetch(new Request('http://local/v1/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body,
    }));

describe('unified server security', () => {
    test('health is public', async () => {
        const response = await app.fetch(new Request('http://local/health'));
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ status: 'ok', service: 'unified', pid: process.pid });
    });

    test('rejects requests without a valid bearer token', async () => {
        expect((await app.fetch(new Request('http://local/v1/models'))).status).toBe(401);
        const wrong = await app.fetch(new Request('http://local/v1/models', { headers: { authorization: 'Bearer nope' } }));
        expect(wrong.status).toBe(401);
    });

    test('accepts a valid bearer token', async () => {
        const response = await app.fetch(new Request('http://local/v1/models', { headers: { authorization: `Bearer ${key}` } }));
        expect(response.status).toBe(200);
    });

    test('returns 400 for malformed JSON', async () => {
        const response = await chat({ authorization: `Bearer ${key}` }, '{bad');
        expect(response.status).toBe(400);
    });

    test('refuses gateway actions a web page sent', async () => {
        const action = (path: string, headers: Record<string, string>) =>
            app.fetch(new Request(`http://local${path}`, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'text/plain', ...headers } }));
        expect((await action('/v1/gateway/refresh', { origin: 'http://localhost:5173' })).status).toBe(403);
        expect((await action('/v1/gateway/refresh', { 'sec-fetch-site': 'same-site' })).status).toBe(403);
        expect((await action('/v1/gateway/providers/unknown/check', { origin: 'http://localhost:5173' })).status).toBe(403);
        expect((await action('/v1/gateway/providers/unknown/check', {})).status).toBe(404);
    });

    test('refuses model API calls from other web pages', async () => {
        const paths = ['/v1/chat/completions', '/api/chat/completions', '/api/v1/chat/completions', '/v1/messages', '/api/v1/messages', '/v1/messages/count_tokens', '/v1/responses', '/api/v1/responses', '/v1/images/generations', '/v1/decisions', '/v1/systemone'];
        for (const path of paths) {
            const response = await app.fetch(new Request(`http://local${path}`, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'text/plain', origin: 'http://localhost:5173' }, body: '{bad' }));
            expect(response.status).toBe(403);
        }
    });

    test('accepts model API calls from the extension, the gateway page and native clients', async () => {
        const allowed: Record<string, string>[] = [{ origin: 'chrome-extension://dammhajbcgfiiaokdhfchhncfaknaemj', 'sec-fetch-site': 'cross-site' }, { origin: 'http://local', 'sec-fetch-site': 'same-origin' }, {}];
        for (const headers of allowed) {
            expect((await chat({ authorization: `Bearer ${key}`, ...headers }, '{bad')).status).toBe(400);
        }
    });

    test('returns 413 for oversized bodies', async () => {
        const response = await chat({ authorization: `Bearer ${key}` }, 'a'.repeat(26 * 1024 * 1024));
        expect(response.status).toBe(413);
    });
});
