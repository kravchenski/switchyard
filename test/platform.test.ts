import { describe, expect, test } from 'bun:test';
import { parseStartupArgs } from '../src/cli/startup.ts';

describe('cross-platform runtime', () => {
    test('parses portable startup options', () => {
        expect(parseStartupArgs(['--service', 'deepseek', '--skip-checks'])).toMatchObject({
            service: 'deepseek',
            runChecks: false,
            runAuth: true
        });
        expect(parseStartupArgs([])).toMatchObject({ service: 'unified', runAuth: false });
        expect(() => parseStartupArgs(['--service=qwen'])).toThrow('qwen');
        expect(() => parseStartupArgs(['--service=gateway'])).toThrow('gateway');
        expect(() => parseStartupArgs(['--service', 'unknown'])).toThrow();
    });
});
