import { describe, expect, mock, test } from 'claude-code/testing';
import type { On } from 'claude-code';
import type { Engine } from 'claude-code/testing';

const ROOT = '/app/.claude/worktrees/stats';
const MARKETPLACE = `${ROOT}/.claude/mods/.claude-plugin/marketplace.json`;
const HEAD = '/app/.git/worktrees/stats/HEAD';
const SPEC = 'docs/specs/80-split-stats-service.md';
const PLAN = 'docs/plans/80-split-stats-service.plan.md';
const TRACKER_ROW =
  '| Split stats service | [80-split-stats-service](specs/80-split-stats-service.md) | implementing | 2026-06-19 |';
const PULL_REQUEST = 'https://github.com/acme/review-flow/pull/505';

/** The engine resolves a path before the event: on Windows `/repo/x` reaches the fake as `C:\repo\x`. */
const posixPath = (path: string) => path.replace(/^[A-Za-z]:/, '').replaceAll('\\', '/');

/** Another mod's tab: the overview has none of its own and docks under this one. */
const TDD_PANE = {
  plugin: 'overview',
  component: 'Pane',
  requestId: 'tdd-pane',
  props: {
    title: 'TDD · Robert',
    isFocused: false,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 },
    view: {},
  },
} as const;

const SURFACES = ['terminal', 'desktop'] as const;

const PERSON = { kind: 'composer' } as const;
const PRESENTATION = { isFullscreen: true, columns: 160 };

type World = { opened: string[]; files: Map<string, string>; kept: Record<string, unknown> };

function sessionIn(on: On, { isReviewFlow = true, store = {} } = {}): World {
  const world: World = {
    opened: [],
    kept: { ...store },
    files: new Map([
      [`${ROOT}/.git`, 'gitdir: /app/.git/worktrees/stats\n'],
      [HEAD, 'ref: refs/heads/refactor/80-split-stats\n'],
      [`${ROOT}/${SPEC}`, '# Split stats service\n\n## Status: drafted\n'],
      [`${ROOT}/docs/feature-tracker.md`, `| Feature | Spec | Status | Date |\n${TRACKER_ROW}\n`],
      [`${ROOT}/.claude/skills/implement-feature/SKILL.md`, '# implement-feature'],
      [`${ROOT}/.claude/skills/tdd/SKILL.md`, '# tdd'],
    ]),
  };
  if (isReviewFlow) world.files.set(MARKETPLACE, '{ "name": "reviewflow-mods" }');
  on('ui.open', ($, e) => {
    world.opened.push(e.id);
    return { value: { isPlaced: true } };
  });
  on('fs.read', ($, e) => {
    const text = world.files.get(posixPath(e.path));
    if (text === undefined) throw new Error(`ENOENT: ${e.path}`);
    return { value: text };
  });
  on('fs.exists', ($, e) => ({ value: world.files.has(posixPath(e.path)) }));
  on('session.root', () => ({ value: ROOT }));
  on('session.model', () => ({ value: 'Opus 5.5' }));
  on('session.start', ($, e) => ({ cwd: e.cwd }));
  on('command.register', ($, e) => ({ value: { command: e.name } }));
  on('ui.render', { component: 'Pane', requestId: 'tdd-pane' }, ($, e) => {
    const { Text } = $.ui.resolve(e);
    return <Text>RED cycle 3</Text>;
  });
  on('store.get', ($, e) => ({ value: world.kept[e.key] }));
  on('store.set', ($, e) => {
    world.kept[e.key] = e.value;
    return { value: undefined };
  });
  on('prompt.submit', ($, e) => ({ text: e.text }));
  on('turn.complete', ($, e) => ({ text: e.answer }));
  on('tool.call', () => ({ result: 'done' }));
  on('command.run', () => ({ text: 'expanded' }));
  return world;
}

const start = ($: Engine) => $.session.start({ cwd: ROOT, surface: 'terminal', isInteractive: true });

const runCommand = ($: Engine, command: string, args = '') =>
  $.command.run({ command, args, origin: PERSON, presentation: PRESENTATION });

const ask = ($: Engine, text: string) => $.prompt.submit({ text, wait: false, origin: PERSON });

const answered = ($: Engine, answer: string) =>
  $.turn.complete({ answer, durationMs: 10, isAborted: false, turnId: 't-1', reason: 'answer' });

async function startUnfolded($: Engine) {
  await start($);
  await runCommand($, 'overview');
}

async function shownText($: Engine, surface: (typeof SURFACES)[number] = 'terminal'): Promise<string> {
  const pane = await $.ui.mount({ ...TDD_PANE, surface });
  const shown = (await pane.findAll({ type: 'Text' })).map((found) => found.text).join('\n');
  await pane.unmount();
  return shown;
}

async function dockHeight($: Engine) {
  const pane = await $.ui.mount({ ...TDD_PANE, surface: 'terminal' });
  const dock = await pane.find({ key: 'overview-dock' });
  await pane.unmount();
  return dock?.props.height;
}

describe('the overview block under every tab', () => {
  test('is folded to its header line until asked', async ($, on) => {
    mock.clock(on);
    sessionIn(on);
    await start($);

    expect(await dockHeight($)).toBe(1);
    expect(await shownText($)).not.toMatch(/refactor\/80-split-stats/);
  });

  test('unfolds on /overview to a third of the pane, and folds on the next run', async ($, on) => {
    mock.clock(on);
    const world = sessionIn(on);
    await start($);

    await runCommand($, 'overview');
    expect(await dockHeight($)).toBe(10);

    await runCommand($, 'overview');
    expect(await dockHeight($)).toBe(1);
    expect(world.opened).toEqual([]);
  });

  test('unfolds on a press of its header', async ($, on) => {
    mock.clock(on);
    sessionIn(on);
    await start($);

    const pane = await $.ui.mount({ ...TDD_PANE, surface: 'terminal' });
    await pane.press({ key: 'overview-fold' });
    await pane.unmount();

    expect(await dockHeight($)).toBe(10);
  });

  test("sits under the tab's own body, with the branch, worktree and model, on every surface", async ($, on) => {
    mock.clock(on);
    sessionIn(on);
    await startUnfolded($);

    for (const surface of SURFACES) {
      const lines = (await shownText($, surface)).split('\n');
      const body = lines.findIndex((line) => line.includes('RED cycle 3'));
      const branch = lines.findIndex((line) => line.includes('refactor/80-split-stats'));
      expect(body).toBeGreaterThanOrEqual(0);
      expect(branch).toBeGreaterThan(body);
      expect(lines.join('\n')).toMatch(/worktree stats\s+·\s+Opus 5\.5/);
    }
  });

  test('stays out of the tabs of any other project the mod is installed for', async ($, on) => {
    mock.clock(on);
    sessionIn(on, { isReviewFlow: false });
    await start($);

    const pane = await $.ui.mount({ ...TDD_PANE, surface: 'terminal' });
    const dock = await pane.find({ key: 'overview-dock' });
    await pane.unmount();

    expect(dock).toBeUndefined();
  });
});

describe('what is being done', () => {
  test("shows the request that opened the task, not the short answers after it", async ($, on) => {
    mock.clock(on);
    sessionIn(on);
    await startUnfolded($);

    await ask($, 'Split the stats service into two use cases');
    await ask($, 'ok go on');

    expect(await shownText($)).toMatch(/Split the stats service into two use cases/);
  });

  test('names the ReviewFlow skill, typed or called, and leaves other skills out', async ($, on) => {
    mock.clock(on);
    sessionIn(on);
    await startUnfolded($);

    await runCommand($, 'implement-feature', SPEC);
    expect(await shownText($)).toMatch(/skill implement-feature/);

    await $.tool.call({ tool: 'Skill', skill: 'tdd' });
    expect(await shownText($)).toMatch(/skill tdd/);

    await $.tool.call({ tool: 'Skill', skill: 'frontend-design' });
    expect(await shownText($)).toMatch(/skill tdd/);
  });

  test('shows the spec the skill works on, its status in the tracker, and its plan and report', async ($, on) => {
    mock.clock(on);
    const world = sessionIn(on);
    world.files.set(`${ROOT}/${PLAN}`, '# Plan');
    await startUnfolded($);

    await runCommand($, 'implement-feature', SPEC);

    const shown = await shownText($);
    expect(shown).toMatch(/docs\/specs\/80-split-stats-service\.md · implementing/);
    expect(shown).toMatch(/plan\s+docs\/plans\/80-split-stats-service\.plan\.md$/m);
    expect(shown).toMatch(/report\s+docs\/reports\/80-split-stats-service\.report\.md \(none yet\)/);
  });

  test('finds the spec in a file the main loop reads, and rereads its files once the turn ends', async ($, on) => {
    mock.clock(on);
    const world = sessionIn(on);
    await startUnfolded($);

    await $.tool.call({ tool: 'Read', file_path: `${ROOT}/${SPEC}` });
    world.files.set(`${ROOT}/docs/feature-tracker.md`, TRACKER_ROW.replace('implementing', 'implemented'));
    world.files.set(`${ROOT}/docs/reports/80-split-stats-service.report.md`, '# Report');
    await answered($, 'Done.');

    const shown = await shownText($);
    expect(shown).toMatch(/· implemented/);
    expect(shown).not.toMatch(/report\.md \(none yet\)/);
  });

  test('says when the tracker does not list the spec', async ($, on) => {
    mock.clock(on);
    const world = sessionIn(on);
    world.files.set(`${ROOT}/docs/feature-tracker.md`, '| Feature | Spec | Status | Date |\n');
    await startUnfolded($);

    await ask($, `Implement ${SPEC} please, all of it`);

    expect(await shownText($)).toMatch(/not in the feature tracker/);
  });

  test('ignores a plan named after a spec that does not exist', async ($, on) => {
    mock.clock(on);
    sessionIn(on);
    await startUnfolded($);

    await $.tool.call({ tool: 'Read', file_path: `${ROOT}/docs/plans/80-stage-two.plan.md` });

    expect(await shownText($)).not.toMatch(/80-stage-two/);
  });
});

describe('the GitHub issue or pull request', () => {
  test('links the pull request an answer names', async ($, on) => {
    mock.clock(on);
    sessionIn(on);
    await startUnfolded($);

    await answered($, `Pull request opened: ${PULL_REQUEST}`);

    const pane = await $.ui.mount({ ...TDD_PANE, surface: 'terminal' });
    const links = await pane.findAll({ type: 'Link' });
    await pane.unmount();
    expect(links.map((found) => found.props.href)).toEqual([PULL_REQUEST]);
    expect(links.map((found) => found.props.label)).toEqual(['pull request #505']);
  });

  test('keeps it under the branch it was named on, for the next session', async ($, on) => {
    mock.clock(on);
    const world = sessionIn(on);
    await start($);

    await ask($, `Fix the review comments of ${PULL_REQUEST}`);

    expect(world.kept[`link:${ROOT}:refactor/80-split-stats`]).toBe(PULL_REQUEST);
  });

  test("shows the branch's link an earlier session kept", async ($, on) => {
    mock.clock(on);
    sessionIn(on, { store: { [`link:${ROOT}:refactor/80-split-stats`]: PULL_REQUEST } });
    await startUnfolded($);

    expect(await shownText($)).toMatch(/pull request #505/);
  });

  test('keeps nothing on master, where one branch carries many tasks', async ($, on) => {
    mock.clock(on);
    const world = sessionIn(on);
    world.files.set(HEAD, 'ref: refs/heads/master\n');
    await start($);

    await ask($, `Look at https://github.com/acme/review-flow/issues/46 first`);

    expect(world.kept).toEqual({});
    await runCommand($, 'overview');
    expect(await shownText($)).toMatch(/issue #46/);
  });
});

describe('the /panes command', () => {
  test('reaches the tab mods beneath, then answers for them', async ($, on) => {
    mock.clock(on);
    const reached: string[] = [];
    on('command.run', { command: 'panes' }, ($, e) => {
      reached.push(e.command);
      return { text: 'answered beneath' };
    });
    sessionIn(on);
    await start($);

    const { text } = await runCommand($, 'panes');

    expect(reached).toEqual(['panes']);
    expect(text).toBe('Every harness tab opened.');
  });

  test('answers even when no tab mod is installed', async ($, on) => {
    mock.clock(on);
    on('command.run', { command: 'panes' }, () => {
      throw new Error('no command named panes');
    });
    sessionIn(on);
    await start($);

    const { text } = await runCommand($, 'panes');

    expect(text).toBe('Every harness tab opened.');
  });
});
