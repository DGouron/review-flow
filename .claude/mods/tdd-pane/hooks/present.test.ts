import { describe, expect, test } from 'claude-code/testing';

import type { TddCycle } from '../types';
import { INITIAL_CYCLE } from './cycle';
import { formatElapsed, listProgress, mismatchText, runSummary, statusLine } from './present';

const RED: TddCycle = { ...INITIAL_CYCLE, phase: 'RED', cycle: 3, test: 'keeps the order the gateway gives' };

describe('statusLine', () => {
  test('names the phase, the cycle and the armed test in one line', () => {
    expect(statusLine(RED)).toBe('🔴 RED · cycle 3 · keeps the order the gateway gives');
  });

  test('stays under 80 characters with the longest phase, a long test and a warning', () => {
    const worst: TddCycle = {
      ...RED,
      phase: 'REFINING',
      cycle: 128,
      test: 'x'.repeat(120),
      mismatch: { kind: 'green-fails', phase: 'REFINING' },
    };
    const line = statusLine(worst) ?? '';
    expect(line).toMatch(/⚠ the run disagrees$/);
    expect([...line].length).toBeLessThan(80);
  });

  test('clears the line while no phase is announced', () => {
    expect(statusLine(INITIAL_CYCLE)).toBeUndefined();
  });
});

describe('formatElapsed', () => {
  test('reads seconds, minutes and hours the short way', () => {
    expect([formatElapsed(42_000), formatElapsed(134_000), formatElapsed(3_900_000)]).toEqual([
      '42s',
      '2m 14s',
      '1h 05m',
    ]);
  });
});

describe('listProgress', () => {
  test('counts by state, never as a fraction of a total the list does not know', () => {
    const list = [
      { name: 'a', state: 'done' as const },
      { name: 'b', state: 'done' as const },
      { name: 'c', state: 'armed' as const },
      { name: 'd', state: 'candidate' as const },
      { name: 'e', state: 'struck' as const },
    ];
    expect(listProgress(list)).toBe('✅ 2 · ▶ 1 · ○ 1 · struck 1');
  });
});

describe('runSummary and mismatchText', () => {
  test('say what the last run counted', () => {
    const run = { verdict: 'red' as const, passed: 6, failed: 1, failedFiles: 1, command: 'yarn test:ci', at: 0 };
    expect(runSummary(run)).toBe('✗ red · 1 failing · 6 passing');
  });

  test('say why a green RED proves nothing', () => {
    expect(mismatchText({ kind: 'red-passes', phase: 'RED' })).toMatch(/proves nothing/);
  });
});
