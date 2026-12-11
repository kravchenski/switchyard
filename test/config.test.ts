import { describe, expect, test } from 'bun:test';
import { loadConfig, parseEnv, SWITCHYARD_EXTENSION_ORIGIN } from '../src/config.ts';

describe('parseEnv', () => {
    test('applies defaults for missing and blank values', () => {
        expect(parseEnv({ UNIFIED_PORT: '', GATEWAY_API_KEY: '  ' })).toEqual({
            UNIFIED_PORT: 3260,
            HOST: '127.0.0.1',
            SESSION_DIR: 'session',
            GATEWAY_API_KEY: undefined,
            EXTENSION_ORIGINS: SWITCHYARD_EXTENSION_ORIGIN,
            AUTO_MODELS: undefined,
            WEB_CHAT_MIN_INTERVAL_MS: 2_000,
            AUTO_FIRST_CHUNK_TIMEOUT_MS: 60_000,
            AUTO_HEDGE_AFTER_MS: 3_000,
            LONG_PROMPT_CHARS: 240_000,
            WEB_FIRST_CHUNK_TIMEOUT_MS: 150_000,
            WEB_CHAT_WARMUP: 'on',
            MODEL_REFRESH_MINUTES: 360,
        });
    });

    test('coerces provided values', () => {
        const env = parseEnv({ UNIFIED_PORT: '8080', HOST: '127.0.0.1', GATEWAY_API_KEY: 'secret', AUTO_MODELS: 'auto-a,auto-b' });
        expect(env).toMatchObject({ UNIFIED_PORT: 8080, HOST: '127.0.0.1', GATEWAY_API_KEY: 'secret', AUTO_MODELS: 'auto-a,auto-b' });
    });

    test('rejects invalid values', () => {
        expect(() => parseEnv({ UNIFIED_PORT: 'abc' })).toThrow('UNIFIED_PORT');
        expect(() => parseEnv({ UNIFIED_PORT: '70000' })).toThrow('UNIFIED_PORT');
        expect(() => parseEnv({ MODEL_REFRESH_MINUTES: '-1' })).toThrow('MODEL_REFRESH_MINUTES');
    });

    test('loads from the given environment at call time', () => {
        expect(loadConfig({ UNIFIED_PORT: '4000' }).UNIFIED_PORT).toBe(4000);
    });
});
