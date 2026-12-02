import { describe, expect, mock, test } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';

import { TYPING } from './pane';
import { ROBERT_LINES } from './robertLines';

const TOOL = 'mcp__tdd-pane__tdd_phase';
const SURFACES = ['terminal', 'desktop'] as const;

const VITEST_GREEN = ' Test Files  2 passed (2)\n      Tests  7 passed (7)\n';
const VITEST_RED = ' Test Files  1 failed | 1 passed (2)\n      Tests  1 failed | 6 passed (7)\n';

const PERSON_RUNS_TDD_PANE = {
  command: 'tdd-pane',
  args: '',
  origin: { kind: 'composer' as const },
  presentation: { isFullscreen: false, columns: 80 },
};

const PANE_PROPS = {
  title: 'TDD · Robert',
  isFocused: false,
  bodyColumns: 60,
  placement: 'dock' as const,
  scroll: { offset: 0, bodyRows: 40 },
  view: {},
};

function quietSurface(on: On): { statuses: (string | undefined)[]; opened: string[]; closed: string[] } {
  const statuses: (string | undefined)[] = [];
  const opened: string[] = [];
  const closed: string[] = [];
  on('ui.status', ($, e) => {
    statuses.push(e.text);
    return { value: undefined };
  });
  on('ui.open', ($, e) => {
    opened.push(e.id);
    return { value: { isPlaced: true } };
  });
  on('ui.close', ($, e) => {
    closed.push(e.id);
    return { value: undefined };
  });
  on('ui.panes', () => ({
    value: opened
      .filter((id) => !closed.includes(id))
      .map((id) => ({ id, title: id, isShown: true, isFocused: false, isPlaced: true })),
  }));
  return { statuses, opened, closed };
}

function bashAnswers(on: On, output: string): void {
  on('tool.call', { tool: 'Bash' }, () => ({
    result: { stdout: output, stderr: '', interrupted: false },
    text: output,
  }));
}

async function shownText($: Engine, surface: (typeof SURFACES)[number]): Promise<string> {
  const pane = await $.ui.mount({
    plugin: 'tdd-pane',
    surface,
    component: 'Pane',
    requestId: 'tdd-pane',
    props: PANE_PROPS,
  });
  const shown = (await pane.findAll({ type: 'Text' })).map((found) => found.text).join('\n');
  await pane.unmount();
  return shown;
}

const saysOneOf = (shown: string, lines: readonly string[]) => lines.some((line) => shown.includes(line));

describe('the phase announcement', () => {
  test('shows the phase and the armed test in the pane, and on the status line', async ($, on) => {
    mock.clock(on, { now: 1_000 });
    const surface = quietSurface(on);

    await $.tool.call({ tool: TOOL, phase: 'RED', cycle: 3, test: 'keeps the order the gateway gives' });

    for (const where of SURFACES) {
      const shown = await shownText($, where);
      expect(shown).toMatch(/RED/);
      expect(shown).toMatch(/keeps the order the gateway gives/);
      expect(shown).toMatch(/cycle 3/);
    }
    expect(surface.statuses.at(-1)).toMatch(/RED · cycle 3 · keeps the order/);
  });

  test('shows how long the phase has lasted', async ($, on) => {
    const clock = mock.clock(on, { now: 1_000 });
    quietSurface(on);

    await $.tool.call({ tool: TOOL, phase: 'SUPER GREEN', test: 'a' });
    await clock.advance(134_000);

    expect(await shownText($, 'terminal')).toMatch(/2m 14s/);
  });

  test('shows the test list with its progress counted by state', async ($, on) => {
    mock.clock(on);
    quietSurface(on);

    await $.tool.call({
      tool: TOOL,
      phase: 'RED',
      test: 'b',
      testList: [
        { name: 'a', state: 'done' },
        { name: 'b', state: 'armed' },
        { name: 'c', state: 'candidate' },
      ],
    });

    expect(await shownText($, 'terminal')).toMatch(/✅ 1 · ▶ 1 · ○ 1/);
  });

  test("plays the phase's scene in the pane, and moves it with time", async ($, on) => {
    const clock = mock.clock(on, { now: 1_000 });
    quietSurface(on);

    await $.tool.call({ tool: TOOL, phase: 'RED', test: 'a' });
    const before = await shownText($, 'terminal');
    await clock.advance(500);

    expect(before).toMatch(/◎/);
    expect(await shownText($, 'terminal')).not.toBe(before);
  });

  test('refuses a phase the tdd skill does not name, and says which ones it knows', async ($, on) => {
    mock.clock(on);
    quietSurface(on);

    const answer = await $.tool.call({ tool: TOOL, phase: 'GREEN' });

    expect(answer.deny).toMatch(/RED, SUPER GREEN, REFINING, DISCOVERY, IDLE/);
  });

  test("gives Robert a line from the phase's row", async ($, on) => {
    mock.clock(on);
    quietSurface(on);

    await $.tool.call({ tool: TOOL, phase: 'SUPER GREEN', test: 'a' });

    expect(saysOneOf(await shownText($, 'terminal'), ROBERT_LINES['phase-super-green'])).toBe(true);
  });

  test('closes the cycle on DISCOVERY: a compass in the pane and a line on the list', async ($, on) => {
    mock.clock(on);
    quietSurface(on);

    await $.tool.call({ tool: TOOL, phase: 'REFINING', test: 'a' });
    await $.tool.call({ tool: TOOL, phase: 'DISCOVERY', test: 'a' });

    const shown = await shownText($, 'terminal');
    expect(shown).toMatch(/╭─N─╮/);
    expect(saysOneOf(shown, ROBERT_LINES['cycle-completed'])).toBe(true);
  });

  test('opens the pane on its own the first time a phase is announced', async ($, on) => {
    mock.clock(on);
    const surface = quietSurface(on);

    await $.tool.call({ tool: TOOL, phase: 'RED', test: 'a' });
    await $.tool.call({ tool: TOOL, phase: 'SUPER GREEN', test: 'a' });

    expect(surface.opened).toEqual(['tdd-pane']);
  });

  test('records the phase even when another plugin refuses the pane', async ($, on) => {
    mock.clock(on);
    const statuses: (string | undefined)[] = [];
    on('ui.status', ($, e) => {
      statuses.push(e.text);
      return { value: undefined };
    });
    on('ui.panes', () => ({ value: [] }));
    on('ui.open', () => ({ deny: 'no room for a pane' }));

    const answer = await $.tool.call({ tool: TOOL, phase: 'RED', cycle: 1, test: 'a' });

    expect(answer.deny).toBeUndefined();
    expect(statuses.at(-1)).toMatch(/RED · cycle 1/);
  });
});

describe('a test run seen through Bash', () => {
  test('a passing yarn test:ci under RED is flagged: the test proves nothing', async ($, on) => {
    mock.clock(on);
    quietSurface(on);
    bashAnswers(on, VITEST_GREEN);

    await $.tool.call({ tool: TOOL, phase: 'RED', test: 'a' });
    await $.tool.call({ tool: 'Bash', command: 'yarn test:ci' });

    const shown = await shownText($, 'terminal');
    expect(shown).toMatch(/proves nothing/);
    expect(shown).toMatch(/7 passing/);
    expect(saysOneOf(shown, ROBERT_LINES['mismatch-red-passes'])).toBe(true);
  });

  test('a red run under SUPER GREEN is flagged', async ($, on) => {
    mock.clock(on);
    quietSurface(on);
    bashAnswers(on, VITEST_RED);

    await $.tool.call({ tool: TOOL, phase: 'SUPER GREEN', test: 'a' });
    await $.tool.call({ tool: 'Bash', command: 'npx vitest run src/tests/units' });

    expect(await shownText($, 'terminal')).toMatch(/SUPER GREEN announced, run red/);
  });

  test('a red yarn verify under REFINING is flagged on the status line', async ($, on) => {
    mock.clock(on);
    const surface = quietSurface(on);
    bashAnswers(on, VITEST_RED);

    await $.tool.call({ tool: TOOL, phase: 'REFINING', test: 'a' });
    await $.tool.call({ tool: 'Bash', command: 'yarn verify' });

    expect(surface.statuses.at(-1)).toMatch(/⚠ the run disagrees$/);
  });

  test('a red run under RED confirms the phase', async ($, on) => {
    mock.clock(on);
    quietSurface(on);
    bashAnswers(on, VITEST_RED);

    await $.tool.call({ tool: TOOL, phase: 'RED', test: 'a' });
    await $.tool.call({ tool: 'Bash', command: 'yarn test --run' });

    const shown = await shownText($, 'terminal');
    expect(shown).toMatch(/1 failing/);
    expect(shown).not.toMatch(/announced, run/);
  });

  test('a command that runs no tests leaves the pane alone', async ($, on) => {
    mock.clock(on);
    quietSurface(on);
    bashAnswers(on, VITEST_GREEN);

    await $.tool.call({ tool: TOOL, phase: 'RED', test: 'a' });
    await $.tool.call({ tool: 'Bash', command: 'cat vitest.config.ts' });

    expect(await shownText($, 'terminal')).not.toMatch(/passing/);
  });

  test("reads the tool's own record when the model's text holds no summary", async ($, on) => {
    mock.clock(on);
    quietSurface(on);
    on('tool.call', { tool: 'Bash' }, () => ({
      result: { stdout: VITEST_RED, stderr: '', interrupted: false },
      text: 'Output too large. Preview (first 2KB): ✓ src/tests/units/a.test.ts',
    }));

    await $.tool.call({ tool: TOOL, phase: 'SUPER GREEN', test: 'a' });
    await $.tool.call({ tool: 'Bash', command: 'yarn test:ci' });

    expect(await shownText($, 'terminal')).toMatch(/1 failing/);
  });

  test('hands the run back to the model untouched', async ($, on) => {
    mock.clock(on);
    quietSurface(on);
    bashAnswers(on, VITEST_RED);

    const ran = await $.tool.call({ tool: 'Bash', command: 'yarn test:ci' });

    expect(ran.text).toBe(VITEST_RED);
  });
});

describe('Robert in the pane', () => {
  test('dozes before any phase is announced', async ($, on) => {
    mock.clock(on);
    quietSurface(on);

    expect(await shownText($, 'terminal')).toMatch(/─\)─\(─/);
  });

  test('types while a test run is in flight', async ($, on) => {
    const clock = mock.clock(on);
    quietSurface(on);
    on('tool.call', { tool: 'Bash' }, async () => {
      await clock.sleep(2_000);
      return { result: { stdout: VITEST_RED, stderr: '', interrupted: false }, text: VITEST_RED };
    });

    await $.tool.call({ tool: TOOL, phase: 'RED', test: 'a' });
    const running = $.tool.call({ tool: 'Bash', command: 'yarn test:ci' });
    await clock.settle();

    const typing = (await shownText($, 'terminal')).split('\n');
    expect(typing.some((text) => TYPING.some((dots) => dots === text))).toBe(true);
    expect(typing.join('\n')).not.toMatch(/“/);
    expect(typing.join('\n')).toMatch(/\(○\)─\(○\)/);
    await clock.advance(2_000);
    await running;
    const verdict = await shownText($, 'terminal');
    expect(verdict).toMatch(/“/);
    expect(verdict).not.toMatch(/\(○\)─\(○\)/);
  });

  test('blinks on the clock while the pane is open', async ($, on) => {
    const clock = mock.clock(on);
    quietSurface(on);

    await $.tool.call({ tool: TOOL, phase: 'RED', test: 'a' });
    await clock.advance(3_500);
    const blinking = await shownText($, 'terminal');
    await clock.advance(500);
    const open = await shownText($, 'terminal');

    expect(blinking).toMatch(/\(─\)─\(─\)/);
    expect(open).toMatch(/\(●\)─\(●\)/);
  });

  test('starts its clock again when a reload finds the pane already open', async ($, on) => {
    const clock = mock.clock(on);
    const surface = quietSurface(on);
    on('tool.register', ($, e) => ({ value: { tool: e.name } }));
    on('command.register', ($, e) => ({ value: { command: e.name } }));
    on('session.start', ($, e) => ({ cwd: e.cwd }));
    surface.opened.push('tdd-pane');
    await $.tool.call({ tool: TOOL, phase: 'RED', test: 'a' });

    await $.session.start({ cwd: '/app', surface: 'terminal', isInteractive: true });
    await clock.advance(6 * 60_000);

    expect(saysOneOf(await shownText($, 'terminal'), ROBERT_LINES['long-phase'])).toBe(true);
  });

  test('speaks up after a long time in RED', async ($, on) => {
    const clock = mock.clock(on);
    quietSurface(on);

    await $.tool.call({ tool: TOOL, phase: 'RED', test: 'a' });
    await clock.advance(6 * 60_000);

    expect(saysOneOf(await shownText($, 'terminal'), ROBERT_LINES['long-phase'])).toBe(true);
  });
});

describe('the /tdd-pane command', () => {
  test('opens the pane the person asked for', async ($, on) => {
    mock.clock(on);
    const surface = quietSurface(on);

    const { text } = await $.command.run(PERSON_RUNS_TDD_PANE);

    expect(surface.opened).toEqual(['tdd-pane']);
    expect(text).toMatch(/opened/);
  });

  test('closes it when it is already open', async ($, on) => {
    mock.clock(on);
    const surface = quietSurface(on);

    await $.command.run(PERSON_RUNS_TDD_PANE);
    const { text } = await $.command.run(PERSON_RUNS_TDD_PANE);

    expect(surface.closed).toEqual(['tdd-pane']);
    expect(text).toMatch(/closed/);
  });

  test('a pane closed with it stays closed when the next phase comes', async ($, on) => {
    mock.clock(on);
    const surface = quietSurface(on);

    await $.command.run(PERSON_RUNS_TDD_PANE);
    await $.command.run(PERSON_RUNS_TDD_PANE);
    await $.tool.call({ tool: TOOL, phase: 'RED', test: 'a' });

    expect(surface.opened).toEqual(['tdd-pane']);
  });
});

describe('the /panes command of the overview', () => {
  test('opens the pane, then hands the command on untouched', async ($, on) => {
    mock.clock(on);
    const surface = quietSurface(on);
    on('command.run', { command: 'panes' }, () => ({ text: 'answered beneath' }));

    const { text } = await $.command.run({ ...PERSON_RUNS_TDD_PANE, command: 'panes' });

    expect(surface.opened).toEqual(['tdd-pane']);
    expect(text).toBe('answered beneath');
  });

  test('still reaches the mods beneath when the pane cannot open', async ($, on) => {
    mock.clock(on);
    on('ui.open', () => ({ deny: 'no room for a pane' }));
    on('command.run', { command: 'panes' }, () => ({ text: 'answered beneath' }));

    const { text } = await $.command.run({ ...PERSON_RUNS_TDD_PANE, command: 'panes' });

    expect(text).toBe('answered beneath');
  });
});
