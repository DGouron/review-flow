import { describe, expect, test } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';

import { HISTORY_SIZE } from './explanation';
import { EMPTY_LINES, entryKey, ROBERT_MARK } from './pane';

const TOOL = 'mcp__robert-pane__robert_explain' as const;
const SURFACES = ['terminal', 'desktop'] as const;

const PERSON_RUNS_ROBERT_PANE = {
  command: 'robert-pane',
  args: '',
  origin: { kind: 'composer' as const },
  presentation: { isFullscreen: false, columns: 80 },
};

const PANE = {
  plugin: 'robert-pane',
  component: 'Pane' as const,
  requestId: 'robert-pane',
  props: {
    title: 'Robert',
    isFocused: false,
    bodyColumns: 60,
    placement: 'dock' as const,
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
};

const STACKED = {
  tool: TOOL,
  title: 'Why stacked PRs',
  body: 'Each lot is **one** pull request based on the previous one.',
  source: 'implement-feature',
};

function quietSurface(on: On): { opened: string[]; closed: string[] } {
  const opened: string[] = [];
  const closed: string[] = [];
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
  return { opened, closed };
}

async function shownText($: Engine, surface: (typeof SURFACES)[number]): Promise<string> {
  const pane = await $.ui.mount({ ...PANE, surface });
  const texts = (await pane.findAll({ type: 'Text' })).map((found) => found.text);
  const markdown = (await pane.findAll({ type: 'Markdown' })).map((found) => found.text);
  const buttons = (await pane.findAll({ type: 'Button' })).map((found) => found.text);
  await pane.unmount();
  return [...texts, ...markdown, ...buttons].join('\n');
}

async function shownTitle($: Engine): Promise<string | undefined> {
  return (await shownText($, 'terminal')).split('\n').find((line) => line.startsWith(`${ROBERT_MARK} `));
}

describe('an explanation posted through the tool', () => {
  test('shows its title, its markdown body and its source in the pane', async ($, on) => {
    quietSurface(on);

    const answer = await $.tool.call(STACKED);

    expect(answer.deny).toBeUndefined();
    for (const where of SURFACES) {
      const shown = await shownText($, where);
      expect(shown).toMatch(/Why stacked PRs/);
      expect(shown).toMatch(/Each lot is \*\*one\*\* pull request/);
      expect(shown).toMatch(/implement-feature/);
    }
  });

  test('is tagged explanation when it names no source', async ($, on) => {
    quietSurface(on);

    await $.tool.call({ tool: TOOL, title: 'Why a port', body: 'The domain owns the contract.' });

    expect(await shownText($, 'terminal')).toMatch(/explanation/);
  });

  test('opens the Robert tab on its own, once', async ($, on) => {
    const surface = quietSurface(on);

    await $.tool.call(STACKED);
    await $.tool.call({ ...STACKED, title: 'Again' });

    expect(surface.opened).toEqual(['robert-pane']);
  });

  test('is kept even when another plugin refuses the pane', async ($, on) => {
    on('ui.panes', () => ({ value: [] }));
    on('ui.open', () => ({ deny: 'no room for a pane' }));

    const answer = await $.tool.call(STACKED);

    expect(answer.deny).toBeUndefined();
    expect(await shownText($, 'terminal')).toMatch(/Why stacked PRs/);
  });
});

describe('the history', () => {
  test('shows the newest explanation, the older ones listed under it', async ($, on) => {
    quietSurface(on);

    await $.tool.call({ ...STACKED, title: 'First', source: 'tdd' });
    await $.tool.call({ ...STACKED, title: 'Second' });

    expect(await shownTitle($)).toBe(`${ROBERT_MARK} Second`);
    expect(await shownText($, 'terminal')).toMatch(/▸ tdd · First/);
  });

  test('keeps the last explanations only', async ($, on) => {
    quietSurface(on);

    for (let count = 1; count <= HISTORY_SIZE + 2; count++) {
      await $.tool.call({ ...STACKED, title: `Explanation ${count}` });
    }

    const shown = await shownText($, 'terminal');
    expect(shown).toMatch(new RegExp(`Explanation ${HISTORY_SIZE + 2}`));
    expect(shown).toMatch(/Explanation 3\b/);
    expect(shown).not.toMatch(/Explanation 2\b/);
    expect(shown).not.toMatch(/Explanation 1\b/);
  });

  test('shows an older explanation when the person presses it', async ($, on) => {
    quietSurface(on);
    await $.tool.call({ ...STACKED, title: 'First', body: 'The body of the first.' });
    await $.tool.call({ ...STACKED, title: 'Second' });

    const pane = await $.ui.mount({ ...PANE, surface: 'terminal' });
    await pane.press({ key: entryKey(1) });
    await pane.unmount();

    expect(await shownTitle($)).toBe(`${ROBERT_MARK} First`);
    expect(await shownText($, 'terminal')).toMatch(/The body of the first\./);
  });

  test('brings the newest back to the top when one more is posted', async ($, on) => {
    quietSurface(on);
    await $.tool.call({ ...STACKED, title: 'First' });
    await $.tool.call({ ...STACKED, title: 'Second' });
    const pane = await $.ui.mount({ ...PANE, surface: 'terminal' });
    await pane.press({ key: entryKey(1) });
    await pane.unmount();

    await $.tool.call({ ...STACKED, title: 'Third' });

    expect(await shownTitle($)).toBe(`${ROBERT_MARK} Third`);
  });

  test('says Robert has nothing on the board before the first one', async ($, on) => {
    quietSurface(on);

    const shown = await shownText($, 'terminal');

    for (const line of EMPTY_LINES) expect(shown).toContain(line);
  });
});

describe('an input the tool refuses', () => {
  const REFUSED = [
    ['no title', { tool: TOOL, body: 'b' }, /title/],
    ['a blank body', { tool: TOOL, title: 't', body: '   ' }, /body/],
    ['a source that is no tag', { tool: TOOL, title: 't', body: 'b', source: 'Implement Feature' }, /source/],
  ] as const;

  for (const [name, input, reason] of REFUSED) {
    test(`is answered with what is wrong: ${name}`, async ($, on) => {
      const surface = quietSurface(on);

      const answer = await $.tool.call(input);

      expect(answer.deny).toMatch(reason);
      expect(surface.opened).toEqual([]);
      expect(await shownText($, 'terminal')).toContain(EMPTY_LINES[0]);
    });
  }
});

describe('the /robert-pane command', () => {
  test('opens the tab, and closes it on the next run', async ($, on) => {
    const surface = quietSurface(on);

    const opened = await $.command.run(PERSON_RUNS_ROBERT_PANE);
    const closed = await $.command.run(PERSON_RUNS_ROBERT_PANE);

    expect(opened.text).toMatch(/opened/);
    expect(closed.text).toMatch(/closed/);
    expect(surface.closed).toEqual(['robert-pane']);
  });

  test('a tab closed with it stays closed when the next explanation comes', async ($, on) => {
    const surface = quietSurface(on);

    await $.command.run(PERSON_RUNS_ROBERT_PANE);
    await $.command.run(PERSON_RUNS_ROBERT_PANE);
    await $.tool.call(STACKED);

    expect(surface.opened).toEqual(['robert-pane']);
  });
});

describe('the /panes command of the overview', () => {
  test('opens the Robert tab, then hands the command on untouched', async ($, on) => {
    const surface = quietSurface(on);
    on('command.run', { command: 'panes' }, () => ({ text: 'answered beneath' }));

    const { text } = await $.command.run({ ...PERSON_RUNS_ROBERT_PANE, command: 'panes' });

    expect(surface.opened).toEqual(['robert-pane']);
    expect(text).toBe('answered beneath');
  });

  test('still reaches the mods beneath when the tab cannot open', async ($, on) => {
    on('ui.open', () => ({ deny: 'no room for a pane' }));
    on('command.run', { command: 'panes' }, () => ({ text: 'answered beneath' }));

    const { text } = await $.command.run({ ...PERSON_RUNS_ROBERT_PANE, command: 'panes' });

    expect(text).toBe('answered beneath');
  });
});

describe('a turn that ends waiting on a decision', () => {
  const ends = ($: Engine, answer: string, agentId?: string) =>
    $.turn.complete({ answer, durationMs: 10, isAborted: false, turnId: 't-1', reason: 'answer', agentId });

  function notifications(on: On): string[] {
    const notified: string[] = [];
    on('ui.notify', ($, e) => {
      notified.push(`${e.title} · ${e.text}`);
      return { value: { isSent: true, channel: 'terminal_bell' } };
    });
    on('turn.complete', ($, e) => ({ text: e.answer }));
    return notified;
  }

  test('tells a person looking elsewhere that Robert waits on their call', async ($, on) => {
    const notified = notifications(on);

    await ends($, 'Cycle 3 green.\n\n🛑 **STOP — the gateway port name**\n\n- A\n- B');

    expect(notified).toEqual(['Robert · Robert is waiting on your call: the gateway port name']);
  });

  test('stays quiet on an answer that hands nothing to decide', async ($, on) => {
    const notified = notifications(on);

    await ends($, 'Cycle 3 green, moving to the next one.');

    expect(notified).toEqual([]);
  });

  test("stays quiet on a subagent's STOP, which its caller relays", async ($, on) => {
    const notified = notifications(on);

    await ends($, '🛑 **STOP — the port name**', 'agent-1');

    expect(notified).toEqual([]);
  });

  test('hands the turn on untouched when the notification fails', async ($, on) => {
    on('ui.notify', () => {
      throw new Error('no terminal');
    });
    on('turn.complete', ($, e) => ({ text: e.answer }));

    const answered = await ends($, '🛑 STOP — the port name');

    expect(answered.text).toBe('🛑 STOP — the port name');
  });
});
