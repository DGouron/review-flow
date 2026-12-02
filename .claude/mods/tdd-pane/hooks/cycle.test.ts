import { describe, expect, test } from 'claude-code/testing';

import { announce, INITIAL_CYCLE, readAnnouncement, recordRun } from './cycle';

const LIST = [
  { name: 'returns an empty list when no tags', state: 'done' as const },
  { name: 'keeps the order the gateway gives', state: 'armed' as const },
  { name: 'ignores a closed merge request', state: 'candidate' as const },
];

const RED_RUN = {
  verdict: 'red' as const,
  passed: 4,
  failed: 1,
  failedFiles: 1,
  command: 'yarn test:ci',
  at: 5_000,
};
const GREEN_RUN = { ...RED_RUN, verdict: 'green' as const, passed: 5, failed: 0, failedFiles: 0 };

describe('announce', () => {
  test('a RED announcement arms the test and starts the phase clock', () => {
    const { cycle, event } = announce(
      INITIAL_CYCLE,
      { phase: 'RED', cycle: 3, test: 'keeps the order the gateway gives', testList: LIST },
      1_000,
    );
    expect(cycle).toMatchObject({
      phase: 'RED',
      cycle: 3,
      test: 'keeps the order the gateway gives',
      testList: LIST,
      phaseStartedAt: 1_000,
    });
    expect(event).toBe('phase-red');
  });

  test('a phase announced again keeps its clock and the list it already had', () => {
    const red = announce(INITIAL_CYCLE, { phase: 'RED', test: 'a', testList: LIST }, 1_000).cycle;
    const again = announce(red, { phase: 'RED', test: 'a', contradiction: 'one item was enough' }, 9_000);
    expect(again.cycle).toMatchObject({
      phaseStartedAt: 1_000,
      testList: LIST,
      contradiction: 'one item was enough',
    });
    expect(again.event).toBeNull();
  });

  test('REFINING is entered with its own event', () => {
    const superGreen = announce(INITIAL_CYCLE, { phase: 'SUPER GREEN', test: 'a' }, 1_000).cycle;
    expect(announce(superGreen, { phase: 'REFINING' }, 2_000).event).toBe('phase-refining');
  });

  test('DISCOVERY closes a cycle', () => {
    const refining = announce(INITIAL_CYCLE, { phase: 'REFINING', test: 'a' }, 1_000).cycle;
    const { event } = announce(refining, { phase: 'DISCOVERY' }, 2_000);
    expect(event).toBe('cycle-completed');
  });

  test('IDLE puts the armed test and the list down: nothing is being worked on', () => {
    const red = announce(
      INITIAL_CYCLE,
      { phase: 'RED', test: 'a', tpp: '{} → constant', testList: LIST },
      1_000,
    ).cycle;
    const { cycle } = announce(red, { phase: 'IDLE' }, 2_000);
    expect(cycle).toMatchObject({ phase: 'IDLE', test: null, tpp: null, contradiction: null, testList: [] });
  });

  test('a new phase forgets the mismatch the previous one raised', () => {
    const red = announce(INITIAL_CYCLE, { phase: 'RED', test: 'a' }, 1_000).cycle;
    const contradicted = recordRun(red, GREEN_RUN).cycle;
    const { cycle } = announce(contradicted, { phase: 'SUPER GREEN' }, 6_000);
    expect(cycle.mismatch).toBeNull();
    expect(cycle.test).toBe('a');
  });
});

describe('recordRun', () => {
  const red = announce(INITIAL_CYCLE, { phase: 'RED', test: 'a' }, 1_000).cycle;
  const superGreen = announce(red, { phase: 'SUPER GREEN' }, 2_000).cycle;
  const refining = announce(superGreen, { phase: 'REFINING' }, 3_000).cycle;
  const discovery = announce(refining, { phase: 'DISCOVERY' }, 4_000).cycle;

  test('a red run under RED confirms the phase', () => {
    const { cycle, event } = recordRun(red, RED_RUN);
    expect(cycle).toMatchObject({ lastRun: RED_RUN, mismatch: null });
    expect(event).toBe('run-red');
  });

  test('a green run under RED means the test proves nothing', () => {
    const { cycle, event } = recordRun(red, GREEN_RUN);
    expect(cycle.mismatch).toEqual({ kind: 'red-passes', phase: 'RED' });
    expect(event).toBe('mismatch-red-passes');
  });

  test('a red run under SUPER GREEN contradicts the phase', () => {
    const { cycle, event } = recordRun(superGreen, RED_RUN);
    expect(cycle.mismatch).toEqual({ kind: 'green-fails', phase: 'SUPER GREEN' });
    expect(event).toBe('mismatch-green-fails');
  });

  test('a red run under REFINING contradicts the phase', () => {
    expect(recordRun(refining, RED_RUN).cycle.mismatch).toEqual({ kind: 'green-fails', phase: 'REFINING' });
  });

  test('a run during DISCOVERY is kept without a verdict on the phase', () => {
    const { cycle, event } = recordRun(discovery, RED_RUN);
    expect(cycle.mismatch).toBeNull();
    expect(event).toBe('run-red');
  });

  test('a green run after a contradicted SUPER GREEN clears the mismatch', () => {
    const contradicted = recordRun(superGreen, RED_RUN).cycle;
    const { cycle, event } = recordRun(contradicted, GREEN_RUN);
    expect(cycle.mismatch).toBeNull();
    expect(event).toBe('run-green');
  });

  test('a run nobody can read changes nothing', () => {
    const unknown = { ...RED_RUN, verdict: 'unknown' as const, failed: 0, failedFiles: 0 };
    expect(recordRun(red, unknown)).toEqual({ cycle: red, event: null });
  });

  test('a run with no phase announced is kept without a verdict on the phase', () => {
    const { cycle, event } = recordRun(INITIAL_CYCLE, RED_RUN);
    expect(cycle).toMatchObject({ lastRun: RED_RUN, mismatch: null });
    expect(event).toBe('run-red');
  });
});

describe('readAnnouncement', () => {
  test('accepts the phase names of the tdd skill', () => {
    expect(readAnnouncement({ phase: 'SUPER GREEN', cycle: 2, test: 'x' })).toEqual({
      phase: 'SUPER GREEN',
      cycle: 2,
      test: 'x',
    });
  });

  test('refuses a phase the skill does not name', () => {
    expect(readAnnouncement({ phase: 'GREEN' })).toMatch(/phase/);
  });

  test('refuses a test list entry with an unknown state', () => {
    expect(readAnnouncement({ phase: 'RED', testList: [{ name: 'a', state: 'maybe' }] })).toMatch(/testList/);
  });
});
