import { atom, read, update } from 'claude-code';
import type { EngineInterface, Register, Timer } from 'claude-code';

import type { TddCycle, TestRun } from '../types';
import {
  announce,
  type CycleChange,
  INITIAL_CYCLE,
  PHASES,
  readAnnouncement,
  recordRun,
  TEST_LIST_STATES,
} from './cycle';
import { drawPane } from './pane';
import { statusLine } from './present';
import { isLongInPhase, QUIET_ROBERT, speak } from './robert';
import { isTestCommand, parseTestRun, type TestRunCounts } from './testRun';

const PANE = 'tdd-pane';
const PANE_TITLE = 'TDD · Robert';
const TOOL = 'mcp__tdd-pane__tdd_phase';
const TICK_MILLISECONDS = 500;

const cycle = atom({ plugin: 'tdd-pane', key: 'cycle' } as const, INITIAL_CYCLE);
const robert = atom({ plugin: 'tdd-pane', key: 'robert' } as const, QUIET_ROBERT);
const tick = atom({ plugin: 'tdd-pane', key: 'tick' } as const, { frame: 0 });
const runsInFlight = atom({ plugin: 'tdd-pane', key: 'runsInFlight' } as const, 0);
const isDismissed = atom({ plugin: 'tdd-pane', key: 'isDismissed' } as const, false);

const TOOL_DESCRIPTION = [
  'Announces a transition of the TDD cycle (the tdd skill) so the person sees it live in the TDD pane.',
  'Call it at every transition: RED (a test armed), SUPER GREEN (minimal behavior, finished writing),',
  'REFINING (what the cycle revealed, or nothing), DISCOVERY (the cycle closes on what it taught the',
  'test list), IDLE when the TDD work stops. Name the armed test, and the TPP transformation and what',
  'the test contradicts while they are known. Send testList at milestones only (first cycle, and when',
  'discovery adds, strikes or moves up a candidate): done = ✅, armed = ▶, candidate = ○, struck = ✗.',
  'Test runs seen through Bash (vitest, yarn test, yarn test:ci, yarn verify) confirm or contradict',
  'the announced phase.',
].join(' ');

const INPUT_SCHEMA = {
  type: 'object',
  properties: {
    phase: { type: 'string', enum: PHASES, description: 'The phase being entered.' },
    cycle: { type: 'integer', minimum: 1, description: 'The cycle number, counted in cycles, never n/total.' },
    test: { type: 'string', description: 'The armed test (▶), as named in the test list.' },
    tpp: { type: 'string', description: 'The TPP transformation, e.g. "scalar → collection (5)".' },
    contradiction: { type: 'string', description: 'What the armed test contradicts in the present code.' },
    testList: {
      type: 'array',
      description: 'The whole test list, unordered candidates. Omit it to keep the last one sent.',
      items: {
        type: 'object',
        properties: { name: { type: 'string' }, state: { type: 'string', enum: TEST_LIST_STATES } },
        required: ['name', 'state'],
      },
    },
  },
  required: ['phase'],
};

let ticker: Timer | undefined;

async function changeCycle(
  $: EngineInterface,
  change: (current: TddCycle) => CycleChange,
): Promise<TddCycle> {
  let applied: CycleChange | undefined;
  const changed = await update($, cycle, (current) => {
    applied = change(current);
    return applied.cycle;
  });
  $.ui.status(statusLine(changed));
  const event = applied?.event ?? null;
  if (event !== null) await update($, robert, (current) => speak(current, event));
  return changed;
}

async function onTick($: EngineInterface) {
  await update($, tick, (current) => ({ frame: current.frame + 1 }));
  const [now, current, speech] = await Promise.all([$.clock.now(), read($, cycle), read($, robert)]);
  if (!isLongInPhase(current, speech, now)) return;
  await update($, robert, (said) => ({
    ...speak(said, 'long-phase'),
    longPhaseSaidAt: current.phaseStartedAt,
  }));
}

function ensureTicking($: EngineInterface) {
  ticker ??= $.clock.every(TICK_MILLISECONDS, () => void onTick($));
}

function stopTicking() {
  ticker?.cancel();
  ticker = undefined;
}

async function isPaneOpen($: EngineInterface): Promise<boolean> {
  return (await $.ui.panes()).some((pane) => pane.id === PANE);
}

async function openPane($: EngineInterface) {
  const opened = await $.ui.open({ id: PANE, title: PANE_TITLE });
  if (opened.isPlaced) ensureTicking($);
}

async function openPaneUnasked($: EngineInterface) {
  if (await read($, isDismissed)) return;
  if (!(await isPaneOpen($))) await openPane($);
}

function outputOf(result: unknown): string {
  if (typeof result !== 'object' || result === null) return '';
  const parts = [Reflect.get(result, 'stdout'), Reflect.get(result, 'stderr')];
  return parts.filter((part) => typeof part === 'string').join('\n');
}

function readRun(ran: { text?: string; result?: unknown }): TestRunCounts {
  const fromText = parseTestRun(ran.text ?? '');
  if (fromText.verdict !== 'unknown') return fromText;
  return parseTestRun(outputOf(ran.result));
}

export const register: Register = (on) => {
  on('session.start', async ($, e, next) => {
    await $.tool.register({ name: 'tdd_phase', description: TOOL_DESCRIPTION, inputSchema: INPUT_SCHEMA });
    await $.command.register({
      name: 'tdd-pane',
      description: 'Opens or closes the TDD pane, where Robert follows the cycle.',
      immediate: true,
    });
    if (await isPaneOpen($)) ensureTicking($);
    return next(e);
  });

  on('tool.call', { tool: TOOL }, async ($, e) => {
    const { tool, tool_use_id, agentId, ...input } = e;
    const announcement = readAnnouncement(input);
    if (typeof announcement === 'string') return { deny: `tdd-pane: ${announcement}.` };
    const now = await $.clock.now();
    const changed = await changeCycle($, (current) => announce(current, announcement, now));
    if (changed.phase !== 'IDLE') await openPaneUnasked($).catch(() => undefined);
    const where = changed.cycle === null ? '' : ` (cycle ${changed.cycle})`;
    return { result: `Phase ${changed.phase}${where} shown in the TDD pane.` };
  }).catch(() => ({ deny: 'tdd-pane: the announcement could not be recorded.' }));

  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    if (!isTestCommand(e.command) || e.run_in_background === true) return next(e);
    await update($, runsInFlight, (count) => count + 1);
    try {
      const ran = await next(e);
      if (ran.deny === undefined) {
        const run: TestRun = { ...readRun(ran), command: e.command, at: await $.clock.now() };
        await changeCycle($, (current) => recordRun(current, run));
      }
      return ran;
    } finally {
      await update($, runsInFlight, (count) => Math.max(0, count - 1));
    }
  }).catch(($, e, next) => next(e));

  on('command.run', { command: 'tdd-pane' }, async ($) => {
    if (await isPaneOpen($)) {
      await update($, isDismissed, () => true);
      await $.ui.close({ id: PANE });
      return { text: 'TDD pane closed.' };
    }
    await update($, isDismissed, () => false);
    await openPane($);
    return { text: 'TDD pane opened.' };
  });

  // /panes belongs to the overview: open this pane, then let the command go on.
  on('command.run', { command: 'panes' }, async ($, e, next) => {
    await update($, isDismissed, () => false);
    await openPane($);
    return next(e);
  }).catch(($, e, next) => next(e));

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    ensureTicking($);
    const [current, speech, { frame }, inFlight, now] = await Promise.all([
      read($, cycle),
      read($, robert),
      read($, tick),
      read($, runsInFlight),
      $.clock.now(),
    ]);
    return drawPane($.ui.resolve(e), {
      cycle: current,
      robert: speech,
      frame,
      runsInFlight: inFlight,
      now,
      bodyColumns: e.props.bodyColumns,
    });
  });

  on('ui.close', { id: PANE }, async ($, e, next) => {
    stopTicking();
    if (e.origin.kind === 'person') await update($, isDismissed, () => true);
    return next(e);
  }).catch(($, e, next) => next(e));
};
