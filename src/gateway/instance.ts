import { createHmac, randomBytes } from 'node:crypto';
import { existsSync, linkSync, mkdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { accountsSecretFile, readSecretFile, writeSecretFile } from '../core/secrets/accounts-secret.ts';

const HEX_KEY = /^[0-9a-f]{64}$/i;

/** The instance key sits next to the accounts secret file, so ACCOUNTS_SECRET_FILE moves both. */
export function instanceKeyFile(env: Record<string, string | undefined> = process.env) {
    return join(dirname(accountsSecretFile(env)), 'instance.key');
}

function storedKey(file: string) {
    const value = readSecretFile(file);
    return value && HEX_KEY.test(value) ? Buffer.from(value, 'hex') : undefined;
}

function createOnce(file: string, value: string) {
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    const temporary = `${file}.${process.pid}.tmp`;
    writeFileSync(temporary, `${value}\n`, { mode: 0o600 });
    try {
        linkSync(temporary, file);
    } catch (error) {
        if ((error as NodeJS.ErrnoException)?.code !== 'EEXIST') throw error;
    } finally {
        unlinkSync(temporary);
    }
}

export function ensureInstanceKey(file: string = instanceKeyFile()): Uint8Array {
    const existing = storedKey(file);
    if (existing) return existing;
    const fresh = randomBytes(32).toString('hex');
    if (existsSync(file)) writeSecretFile(file, fresh);
    else createOnce(file, fresh);
    return storedKey(file) ?? Buffer.from(fresh, 'hex');
}

export function instanceProof(key: Uint8Array, challenge: string): string | undefined {
    if (!HEX_KEY.test(challenge)) return undefined;
    return createHmac('sha256', key).update(Buffer.from(challenge, 'hex')).digest('hex');
}
