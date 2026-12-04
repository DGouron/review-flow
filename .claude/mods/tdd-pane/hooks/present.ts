import type { Color } from 'claude-code';

import type { Mismatch, TddCycle, TddPhase, TestListEntry, TestListState, TestRun } from '../types';

export const PHASE_LOOK: Record<TddPhase, { glyph: string; color: Color }> = {
  RED: { glyph: '🔴', color: 'error' },
  'SUPER GREEN': { glyph: '🟢', color: 'success' },
  REFINING: { glyph: '🔵', color: 'suggestion' },
  DISCOVERY: { glyph: '🧭', color: 'merged' },
  IDLE: { glyph: '💤', color: 'inactive' },
};

export const ENTRY_GLYPH: Record<TestListState, string> = {
  done: '✅',
  armed: '▶',
  candidate: '○',
  struck: '✗',
};

const STATUS_TEST_ROOM = 40;
const STATUS_ROOM = 79;
const SEPARATOR = ' · ';
const CONTRADICTED = '⚠ the run disagrees';

function cut(text: string, room: number): string {
  const glyphs = [...text];
  return glyphs.length <= room ? text : `${glyphs.slice(0, room - 1).join('')}…`;
}

export function statusLine(cycle: TddCycle): string | undefined {
  if (cycle.phase === null) return undefined;
  const head = [`${PHASE_LOOK[cycle.phase].glyph} ${cycle.phase}`];
  if (cycle.cycle !== null) head.push(`cycle ${cycle.cycle}`);
  const tail = cycle.mismatch === null ? [] : [CONTRADICTED];
  if (cycle.test !== null) {
    const taken = [...[...head, '', ...tail].join(SEPARATOR)].length;
    head.push(cut(cycle.test, Math.min(STATUS_TEST_ROOM, STATUS_ROOM - taken)));
  }
  return [...head, ...tail].join(SEPARATOR);
}

export function formatElapsed(milliseconds: number): string {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  if (hours > 0) return `${hours}h ${String(minutes % 60).padStart(2, '0')}m`;
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}

const PROGRESS_LABEL: Record<TestListState, string> = {
  done: '✅',
  armed: '▶',
  candidate: '○',
  struck: 'struck',
};
const PROGRESS_ORDER: readonly TestListState[] = ['done', 'armed', 'candidate', 'struck'];

export function listProgress(list: readonly TestListEntry[]): string {
  return PROGRESS_ORDER.map((state) => ({
    state,
    count: list.filter((entry) => entry.state === state).length,
  }))
    .filter(({ count }) => count > 0)
    .map(({ state, count }) => `${PROGRESS_LABEL[state]} ${count}`)
    .join(' · ');
}

export function runSummary(run: TestRun): string {
  if (run.verdict === 'green') return `✓ green · ${run.passed} passing`;
  const failures = run.failed > 0 ? `${run.failed} failing` : `${run.failedFiles} file(s) failing`;
  return `✗ red · ${failures} · ${run.passed} passing`;
}

export function mismatchText(mismatch: Mismatch): string {
  if (mismatch.kind === 'red-passes') return 'RED announced, run green: the test proves nothing yet.';
  return `${mismatch.phase} announced, run red: not green yet.`;
}
