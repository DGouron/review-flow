import { describe, expect, mock, test } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';

import type { PullRequest } from '../types';
import { DEV_HARNESS, FOUNDATION, MIGRATION_PLAN, PLAN_WITHOUT_LOTS, STACK } from './fixtures';
import { askKey, EMPTY_LINES, NOTHING_TO_MERGE } from './pane';
import { MIN_READ_GAP_MS, REFRESH_MS } from './register';

const ROOT = '/repository';
const PLAN_PATH = `${ROOT}/docs/plans/244-frontend-clean-architecture-migration.plan.md`;
const SURFACES = ['terminal', 'desktop'] as const;

/** The engine resolves a path before the event: on Windows `/repository/x` reaches the fake as `C:\repository\x`. */
const posixPath = (path: string) => path.replace(/^[A-Za-z]:/, '').replaceAll('\\', '/');

const PANE = {
  plugin: 'orchestration-pane',
  component: 'Pane' as const,
  requestId: 'orchestration-pane',
  props: {
    title: 'Orchestration',
    isFocused: false,
    bodyColumns: 100,
    placement: 'dock' as const,
    scroll: { offset: 0, bodyRows: 60 },
    view: {},
  },
};

const PERSON_RUNS = {
  command: 'orchestration',
  origin: { kind: 'composer' as const },
  presentation: { isFullscreen: true, columns: 160 },
};

type Gh = { exitCode: number; stdout: string; stderr: string } | 'missing';

type World = {
  files: Record<string, string>;
  branch: string;
  gh: Gh;
  ran: string[][];
  opened: string[];
  closed: string[];
  filled: string[];
  statuses: (string | undefined)[];
};

const ghPrints = (pulls: readonly PullRequest[]): Gh => ({ exitCode: 0, stdout: JSON.stringify(pulls), stderr: '' });

function sessionIn(on: On, overrides: Partial<World> = {}): World {
  const world: World = {
    files: { [PLAN_PATH]: MIGRATION_PLAN },
    branch: 'worktree-agent-1',
    gh: ghPrints(STACK),
    ran: [],
    opened: [],
    closed: [],
    filled: [],
    statuses: [],
    ...overrides,
  };
  const ran = { stderr: '', isStdoutTruncated: false, isStderrTruncated: false };
  on('process.run', ($, e) => {
    world.ran.push([...e.argv]);
    if (e.argv[0] === 'git') return { value: { ...ran, exitCode: 0, stdout: `${world.branch}\n` } };
    if (world.gh === 'missing') return { deny: 'spawn gh ENOENT' };
    return { value: { ...ran, ...world.gh, exitCode: world.gh.exitCode } };
  });
  on('session.root', () => ({ value: ROOT }));
  on('fs.read', ($, e) => {
    const text = world.files[posixPath(e.path)];
    if (text === undefined) throw new Error(`ENOENT: ${e.path}`);
    return { value: text };
  });
  on('fs.list', ($, e) => {
    const prefix = `${posixPath(e.path)}/`;
    const names = Object.keys(world.files)
      .filter((path) => path.startsWith(prefix))
      .map((path) => path.slice(prefix.length));
    return { value: names.map((name) => ({ name, kind: 'file' as const, size: 0, mtimeMs: 0, isLink: false })) };
  });
  on('ui.open', ($, e) => {
    world.opened.push(e.id);
    return { value: { isPlaced: true } };
  });
  on('ui.close', ($, e) => {
    world.closed.push(e.id);
    return { value: undefined };
  });
  on('ui.panes', () => ({
    value: world.opened
      .filter((id) => !world.closed.includes(id))
      .map((id) => ({ id, title: id, isShown: true, isFocused: false, isPlaced: true })),
  }));
  on('ui.status', ($, e) => {
    world.statuses.push(e.text);
    return { value: undefined };
  });
  on('prompt.fill', ($, e) => {
    world.filled.push(e.text);
    return { isFilled: true };
  });
  on('command.register', ($, e) => ({ value: { command: e.name } }));
  on('session.start', ($, e) => ({ cwd: e.cwd }));
  return world;
}

const ghRuns = (world: World) => world.ran.filter((argv) => argv[0] === 'gh');

const start = ($: Engine) => $.session.start({ cwd: ROOT, surface: 'terminal', isInteractive: true });

async function shownText($: Engine, surface: (typeof SURFACES)[number] = 'terminal'): Promise<string> {
  const pane = await $.ui.mount({ ...PANE, surface });
  const texts = (await pane.findAll({ type: 'Text' })).map((found) => found.text);
  await pane.unmount();
  return texts.join('\n');
}

describe('/orchestration on a plan', () => {
  test('opens the Orchestration tab on the plan a spec number names', async ($, on) => {
    const clock = mock.clock(on);
    const world = sessionIn(on);

    const answer = await $.command.run({ ...PERSON_RUNS, args: '244' });
    await clock.settle();

    expect(answer.text).toMatch(/opened on 244: 6 lots/);
    expect(world.opened).toEqual(['orchestration-pane']);
    for (const surface of SURFACES) {
      const shown = await shownText($, surface);
      expect(shown).toContain('Frontend Clean Architecture migration — master plan');
      expect(shown).toContain('244 Foundation');
      expect(shown).toContain('wave 1b');
    }
  });

  test('takes a path as well', async ($, on) => {
    mock.clock(on);
    const world = sessionIn(on);

    await $.command.run({ ...PERSON_RUNS, args: 'docs/plans/244-frontend-clean-architecture-migration.plan.md' });

    expect(world.opened).toEqual(['orchestration-pane']);
  });

  test('lists the base of the stack first under To merge, its child after it', async ($, on) => {
    const clock = mock.clock(on);
    sessionIn(on, { gh: ghPrints([DEV_HARNESS, FOUNDATION]) });

    await $.command.run({ ...PERSON_RUNS, args: '244' });
    await clock.settle();

    const shown = await shownText($);
    const foundation = shown.indexOf('1. #503 244 Foundation');
    const harness = shown.indexOf('2. #504 255 Frontend dev harness');
    expect(foundation).toBeGreaterThanOrEqual(0);
    expect(harness).toBeGreaterThan(foundation);
    expect(shown).toContain('after #503');
  });

  test('shows each lot with its branch and where its pull request stands', async ($, on) => {
    const clock = mock.clock(on);
    sessionIn(on);

    await $.command.run({ ...PERSON_RUNS, args: '244' });
    await clock.settle();

    const shown = await shownText($);
    expect(shown).toContain('refactor/244-frontend-foundation');
    expect(shown).toContain('open · conflicts');
    expect(shown).toContain('draft');
    expect(shown).toContain('*/248-* · no pull request');
  });

  test('sums the plan up on the status line', async ($, on) => {
    const clock = mock.clock(on);
    const world = sessionIn(on);

    await $.command.run({ ...PERSON_RUNS, args: '244' });
    await clock.settle();

    expect(world.statuses.at(-1)).toBe('Orchestration 244 · 2 to merge');
  });

  test('says so when the plan is not in this checkout, and opens nothing', async ($, on) => {
    mock.clock(on);
    const world = sessionIn(on, { files: {} });

    const answer = await $.command.run({ ...PERSON_RUNS, args: '244' });

    expect(answer.text).toMatch(/No plan 244 in docs\/plans\//);
    expect(world.opened).toEqual([]);
  });

  test('says so when the plan has no lots table', async ($, on) => {
    mock.clock(on);
    const world = sessionIn(on, { files: { [`${ROOT}/docs/plans/12-one-lot.plan.md`]: PLAN_WITHOUT_LOTS } });

    const answer = await $.command.run({ ...PERSON_RUNS, args: '12' });

    expect(answer.text).toMatch(/no lots table/);
    expect(world.opened).toEqual([]);
  });

  test('without a plan, on an unrelated branch, says how to name one', async ($, on) => {
    mock.clock(on);
    const world = sessionIn(on);

    const answer = await $.command.run({ ...PERSON_RUNS, args: '' });

    expect(answer.text).toMatch(/Usage: \/orchestration <plan>/);
    expect(world.opened).toEqual([]);
  });
});

describe('a session on a branch', () => {
  test("opens the tab by itself on the plan of the lot it works on", async ($, on) => {
    const clock = mock.clock(on);
    const world = sessionIn(on, { branch: 'refactor/245-setup-wizard' });

    await start($);
    await clock.settle();

    expect(world.opened).toEqual(['orchestration-pane']);
    expect(await shownText($)).toContain('245 Setup wizard');
  });

  test('on an unrelated branch, with no /orchestration typed, never opens the tab', async ($, on) => {
    const clock = mock.clock(on);
    const world = sessionIn(on, { branch: 'fix/501-require-spec-portable-grep' });

    await start($);
    await clock.settle();
    await clock.advance(REFRESH_MS * 2);

    expect(world.opened).toEqual([]);
    expect(ghRuns(world)).toEqual([]);
  });
});

describe('the read of gh', () => {
  test('happens again periodically while the tab is open', async ($, on) => {
    const clock = mock.clock(on);
    const world = sessionIn(on, { gh: ghPrints([FOUNDATION]) });
    await $.command.run({ ...PERSON_RUNS, args: '244' });
    await clock.settle();
    expect(await shownText($)).not.toContain('#504');

    world.gh = ghPrints([DEV_HARNESS, FOUNDATION]);
    await clock.advance(REFRESH_MS);

    expect(ghRuns(world)).toHaveLength(2);
    expect(await shownText($)).toContain('2. #504 255 Frontend dev harness');
  });

  test('is not asked again sooner than the gap, however often the command runs', async ($, on) => {
    const clock = mock.clock(on);
    const world = sessionIn(on);

    await $.command.run({ ...PERSON_RUNS, args: '244' });
    await clock.settle();
    await $.command.run({ ...PERSON_RUNS, args: '244' });
    await clock.settle();
    expect(ghRuns(world)).toHaveLength(1);

    await clock.advance(MIN_READ_GAP_MS);
    await $.command.run({ ...PERSON_RUNS, args: '244' });
    await clock.settle();
    expect(ghRuns(world)).toHaveLength(2);
  });

  test('stops once the tab is closed', async ($, on) => {
    const clock = mock.clock(on);
    const world = sessionIn(on);
    await $.command.run({ ...PERSON_RUNS, args: '244' });
    await clock.settle();

    const answer = await $.command.run({ ...PERSON_RUNS, args: '' });
    await clock.advance(REFRESH_MS * 3);

    expect(answer.text).toBe('Orchestration tab closed.');
    expect(world.closed).toEqual(['orchestration-pane']);
    expect(ghRuns(world)).toHaveLength(1);
  });

  test('a closed tab does not reopen by itself when the session starts again on a lot branch', async ($, on) => {
    const clock = mock.clock(on);
    const world = sessionIn(on, { branch: 'refactor/245-setup-wizard' });
    await $.command.run({ ...PERSON_RUNS, args: '244' });
    await $.command.run({ ...PERSON_RUNS, args: '' });

    await start($);
    await clock.settle();

    expect(world.opened).toEqual(['orchestration-pane']);
  });

  test('unauthenticated: the lots are still shown, with why the pull requests are not', async ($, on) => {
    const clock = mock.clock(on);
    sessionIn(on, { gh: { exitCode: 4, stdout: '', stderr: 'To get started with GitHub CLI, please run:  gh auth login\n' } });

    await $.command.run({ ...PERSON_RUNS, args: '244' });
    await clock.settle();

    const shown = await shownText($);
    expect(shown).toContain('244 Foundation');
    expect(shown).toContain('gh unavailable: To get started with GitHub CLI, please run:  gh auth login');
    expect(shown).toContain(NOTHING_TO_MERGE);
  });

  test('gh missing from the machine: the tab still opens on the lots', async ($, on) => {
    const clock = mock.clock(on);
    sessionIn(on, { gh: 'missing' });

    await $.command.run({ ...PERSON_RUNS, args: '244' });
    await clock.settle();

    const shown = await shownText($);
    expect(shown).toContain('244 Foundation');
    expect(shown).toMatch(/gh unavailable: .*ENOENT/);
  });

  test('a failed read keeps the last list it had', async ($, on) => {
    const clock = mock.clock(on);
    const world = sessionIn(on, { gh: ghPrints([FOUNDATION]) });
    await $.command.run({ ...PERSON_RUNS, args: '244' });
    await clock.settle();

    world.gh = { exitCode: 1, stdout: '', stderr: 'error connecting to api.github.com' };
    await clock.advance(REFRESH_MS);

    const shown = await shownText($);
    expect(shown).toContain('1. #503 244 Foundation');
    expect(shown).toContain('error connecting to api.github.com');
  });
});

describe('the controls', () => {
  test('ask drafts a check in the prompt and runs nothing', async ($, on) => {
    const clock = mock.clock(on);
    const world = sessionIn(on, { gh: ghPrints([FOUNDATION]) });
    await $.command.run({ ...PERSON_RUNS, args: '244' });
    await clock.settle();
    const ranBefore = world.ran.length;

    const pane = await $.ui.mount({ ...PANE, surface: 'terminal' });
    await pane.press({ key: askKey(FOUNDATION.number) });
    await pane.unmount();

    expect(world.filled).toHaveLength(1);
    expect(world.filled[0]).toContain('Before I merge #503');
    expect(world.ran).toHaveLength(ranBefore);
  });

  test('no command of the mod merges, pushes or comments', async ($, on) => {
    const clock = mock.clock(on);
    const world = sessionIn(on, { branch: 'refactor/244-frontend-foundation' });
    await start($);
    await $.command.run({ ...PERSON_RUNS, args: '244' });
    await clock.advance(REFRESH_MS * 2);

    const writes = world.ran.filter((argv) => argv.some((part) => /^(merge|push|comment|review|edit|close)$/.test(part)));
    expect(writes).toEqual([]);
  });
});

describe('before any plan is followed', () => {
  test('the tab says how to follow one', async ($, on) => {
    mock.clock(on);
    sessionIn(on);

    const shown = await shownText($);

    for (const line of EMPTY_LINES) expect(shown).toContain(line);
  });
});
