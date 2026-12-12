import { createHmac } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'bun:test';

import { ensureInstanceKey, instanceKeyFile, instanceProof } from '../src/gateway/instance.ts';

let app: { fetch: (request: Request) => Response | Promise<Response> };
let key = '';
const dir = mkdtempSync(join(tmpdir(), 'gateway-instance-'));
const previousSecretFile = process.env.ACCOUNTS_SECRET_FILE;

beforeAll(async () => {
    key = process.env.GATEWAY_API_KEY ||= 'test-key';
    process.env.DATA_DIR ||= mkdtempSync(join(tmpdir(), 'gateway-test-'));
    ({ app } = await import('../src/unified/server.ts'));
});

afterAll(() => {
    if (previousSecretFile === undefined) delete process.env.ACCOUNTS_SECRET_FILE;
    else process.env.ACCOUNTS_SECRET_FILE = previousSecretFile;
    rmSync(dir, { recursive: true, force: true });
});

describe('gateway instance key', () => {
    test('lives next to the accounts secret file', () => {
        expect(instanceKeyFile({ ACCOUNTS_SECRET_FILE: join(dir, 'conf', 'secret') })).toBe(join(dir, 'conf', 'instance.key'));
        if (process.platform === 'linux') {
            expect(instanceKeyFile({ HOME: '/home/u', XDG_CONFIG_HOME: '/home/u/.cfg' })).toBe('/home/u/.cfg/free-ai-gateway/instance.key');
            expect(instanceKeyFile({ HOME: '/home/u' })).toBe('/home/u/.config/free-ai-gateway/instance.key');
        }
    });

    test('creates 32 random bytes once and reuses them', () => {
        const file = join(dir, 'fresh', 'instance.key');
        const first = ensureInstanceKey(file);
        expect(readFileSync(file, 'utf8').trim()).toMatch(/^[0-9a-f]{64}$/);
        expect(Buffer.from(first).toString('hex')).toBe(readFileSync(file, 'utf8').trim());
        expect(Buffer.from(ensureInstanceKey(file)).toString('hex')).toBe(Buffer.from(first).toString('hex'));
        if (process.platform !== 'win32') {
            expect(statSync(file).mode & 0o777).toBe(0o600);
            expect(statSync(join(dir, 'fresh')).mode & 0o777).toBe(0o700);
        }
    });

    test('proves the key with an HMAC of the challenge and refuses malformed challenges', () => {
        const instance = new Uint8Array(32).fill(7);
        const challenge = 'ab'.repeat(32);
        expect(instanceProof(instance, challenge)).toBe(createHmac('sha256', instance).update(Buffer.from(challenge, 'hex')).digest('hex'));
        expect(instanceProof(instance, 'ab'.repeat(31))).toBeUndefined();
        expect(instanceProof(instance, 'zz'.repeat(32))).toBeUndefined();
    });

    test('answers GET /v1/gateway/instance with a proof the desktop can check against the file', async () => {
        process.env.ACCOUNTS_SECRET_FILE = join(dir, 'served', 'secret');
        const challenge = '0f'.repeat(32);
        const ask = (query: string, headers: Record<string, string> = { authorization: `Bearer ${key}` }) =>
            app.fetch(new Request(`http://local/v1/gateway/instance${query}`, { headers }));
        const response = await ask(`?challenge=${challenge}`);
        expect(response.status).toBe(200);
        const stored = Buffer.from(readFileSync(join(dir, 'served', 'instance.key'), 'utf8').trim(), 'hex');
        const body = await response.json() as Record<string, unknown>;
        expect(body).toEqual({ proof: createHmac('sha256', stored).update(Buffer.from(challenge, 'hex')).digest('hex') });
        expect(JSON.stringify(body)).not.toContain(stored.toString('hex'));
        expect((await ask('?challenge=xyz')).status).toBe(400);
        expect((await ask('')).status).toBe(400);
        expect((await ask(`?challenge=${challenge}`, { origin: 'http://localhost:5173' })).status).toBe(401);
    });

    test('answers loopback callers without the gateway key so the desktop can check it before sending the key', async () => {
        process.env.ACCOUNTS_SECRET_FILE = join(dir, 'keyless', 'secret');
        const url = `http://127.0.0.1/v1/gateway/instance?challenge=${'1a'.repeat(32)}`;
        const peer = (address: string) => ({ requestIP: () => ({ address }) });

        expect((await app.fetch(new Request(url), peer('127.0.0.1') as never)).status).toBe(200);
        expect((await app.fetch(new Request(url), peer('203.0.113.9') as never)).status).toBe(401);
        expect((await app.fetch(new Request(url, { headers: { origin: 'http://localhost:5173' } }), peer('127.0.0.1') as never)).status).toBe(401);
    });
});
