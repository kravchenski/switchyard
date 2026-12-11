import { describe, expect, test } from 'bun:test';

import { ModelStats } from '../src/core/models/stats.ts';

function watched() {
  const stats = new ModelStats(() => 1_000);
  const changes: string[] = [];
  stats.onChange(stat => changes.push(`${stat.model}:${stat.latencyMs}`));
  return { stats, changes };
}

describe('ModelStats.recordAtLeast', () => {
  test('raises a measured latency that turned out too optimistic', () => {
    const { stats, changes } = watched();
    stats.recordSuccess('m', 100);
    stats.recordAtLeast('m', 3_000);
    expect(stats.get('m')).toMatchObject({ latencyMs: 3_000, successes: 1, failures: 0, lastOutcome: 'success' });
    expect(changes).toEqual(['m:100', 'm:3000']);
  });

  test('leaves a model it never measured and a latency already as high', () => {
    const { stats, changes } = watched();
    stats.recordAtLeast('unknown', 3_000);
    expect(stats.get('unknown')).toBeUndefined();
    stats.recordSuccess('m', 3_000);
    stats.recordAtLeast('m', 3_000);
    stats.recordAtLeast('m', 2_000);
    expect(stats.get('m')!.latencyMs).toBe(3_000);
    expect(changes).toEqual(['m:3000']);
  });
});
