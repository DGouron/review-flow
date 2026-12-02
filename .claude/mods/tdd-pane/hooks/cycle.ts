import type {
  Mismatch,
  RobertEvent,
  TddCycle,
  TddPhase,
  TestListEntry,
  TestListState,
  TestRun,
} from '../types';

export type Announcement = {
  phase: TddPhase;
  cycle?: number;
  test?: string;
  tpp?: string;
  contradiction?: string;
  testList?: TestListEntry[];
};

export type CycleChange = { cycle: TddCycle; event: RobertEvent | null };

export const PHASES: readonly TddPhase[] = ['RED', 'SUPER GREEN', 'REFINING', 'DISCOVERY', 'IDLE'];
export const TEST_LIST_STATES: readonly TestListState[] = ['done', 'armed', 'candidate', 'struck'];

export const INITIAL_CYCLE: TddCycle = {
  phase: null,
  cycle: null,
  test: null,
  tpp: null,
  contradiction: null,
  testList: [],
  phaseStartedAt: null,
  lastRun: null,
  mismatch: null,
};

const ENTERING: Record<TddPhase, RobertEvent> = {
  RED: 'phase-red',
  'SUPER GREEN': 'phase-super-green',
  REFINING: 'phase-refining',
  DISCOVERY: 'cycle-completed',
  IDLE: 'idle',
};

const PUT_DOWN = { test: null, tpp: null, contradiction: null, testList: [] };

export function announce(cycle: TddCycle, announcement: Announcement, now: number): CycleChange {
  const isNewPhase = announcement.phase !== cycle.phase;
  if (announcement.phase === 'IDLE') {
    const idle = { ...cycle, ...PUT_DOWN, phase: 'IDLE' as const, phaseStartedAt: now, mismatch: null };
    return { cycle: idle, event: isNewPhase ? ENTERING.IDLE : null };
  }
  const next: TddCycle = {
    ...cycle,
    phase: announcement.phase,
    cycle: announcement.cycle ?? cycle.cycle,
    test: announcement.test ?? cycle.test,
    tpp: announcement.tpp ?? (isNewPhase ? null : cycle.tpp),
    contradiction: announcement.contradiction ?? (isNewPhase ? null : cycle.contradiction),
    testList: announcement.testList ?? cycle.testList,
    phaseStartedAt: isNewPhase ? now : cycle.phaseStartedAt,
    mismatch: isNewPhase ? null : cycle.mismatch,
  };
  return { cycle: next, event: isNewPhase ? ENTERING[announcement.phase] : null };
}

function mismatchOf(phase: TddPhase | null, run: TestRun): Mismatch | null {
  if (phase === 'RED' && run.verdict === 'green') return { kind: 'red-passes', phase };
  if ((phase === 'SUPER GREEN' || phase === 'REFINING') && run.verdict === 'red') {
    return { kind: 'green-fails', phase };
  }
  return null;
}

export function recordRun(cycle: TddCycle, run: TestRun): CycleChange {
  if (run.verdict === 'unknown') return { cycle, event: null };
  const mismatch = mismatchOf(cycle.phase, run);
  const event: RobertEvent = mismatch ? `mismatch-${mismatch.kind}` : `run-${run.verdict}`;
  return { cycle: { ...cycle, lastRun: run, mismatch }, event };
}

function optionalText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
}

function readTestList(value: unknown): TestListEntry[] | string | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) return 'testList must be an array of { name, state }';
  const entries: TestListEntry[] = [];
  for (const entry of value) {
    const name = optionalText(entry?.name);
    const state = TEST_LIST_STATES.find((known) => known === entry?.state);
    if (name === undefined || state === undefined) {
      return `testList entries need a name and a state among ${TEST_LIST_STATES.join(', ')}`;
    }
    entries.push({ name, state });
  }
  return entries;
}

export function readAnnouncement(input: Record<string, unknown>): Announcement | string {
  const phase = PHASES.find((known) => known === input.phase);
  if (phase === undefined) return `phase must be one of ${PHASES.join(', ')}`;
  const testList = readTestList(input.testList);
  if (typeof testList === 'string') return testList;
  const announcement: Announcement = { phase };
  if (typeof input.cycle === 'number' && Number.isInteger(input.cycle)) announcement.cycle = input.cycle;
  const test = optionalText(input.test);
  if (test !== undefined) announcement.test = test;
  const tpp = optionalText(input.tpp);
  if (tpp !== undefined) announcement.tpp = tpp;
  const contradiction = optionalText(input.contradiction);
  if (contradiction !== undefined) announcement.contradiction = contradiction;
  if (testList !== undefined) announcement.testList = testList;
  return announcement;
}
