import { describe, expect, mock, test } from 'claude-code/testing';
import type { On } from 'claude-code';
import type { Engine } from 'claude-code/testing';

type Screen = { statuses: (string | undefined)[]; toasts: string[] };

const BARREL_BLOCK =
  'Barrel exports are forbidden. Import directly from the source file instead of using index.ts.';
const TESTS_BLOCK = 'Tests failed. Fix them before committing.';
const BRANCH_BLOCK =
  "You are on 'master'. Create a feature branch or use /worktree add <name> first.";

function watchScreen(on: On): Screen {
  const screen: Screen = { statuses: [], toasts: [] };
  on('ui.status', ($, e, next) => {
    screen.statuses.push(e.text);
    return next(e);
  });
  on('ui.toast', ($, e, next) => {
    screen.toasts.push(e.text);
    return next(e);
  });
  return screen;
}

/** The settings hooks of .claude/settings.json, beneath every mod: they answer after `tookMs`. */
function settingsGatesAnswer(on: On, answer: { deny?: string }, tookMs = 0) {
  const clock = mock.clock(on);
  on('classic.PreToolUse', async () => {
    if (tookMs > 0) await clock.sleep(tookMs);
    return answer.deny === undefined ? {} : { deny: answer.deny };
  });
  return clock;
}

function toolsAnswer(on: On, bash: { isFailed?: boolean } = {}) {
  on('tool.call', { tool: ['Edit', 'Write', 'Agent'] }, () => ({ result: 'done' }));
  on('tool.call', { tool: 'Bash' }, () =>
    bash.isFailed === true
      ? { isError: true, result: 'Exit code 1', text: 'Exit code 1' }
      : { result: { stdout: 'Done in 3.2s.', stderr: '', interrupted: false }, text: 'Done in 3.2s.' },
  );
}

const edit = ($: Engine, file_path: string) =>
  $.tool.call({ tool: 'Edit', file_path, old_string: 'a', new_string: 'b' });

const bash = ($: Engine, command: string) =>
  $.tool.call({ tool: 'Bash', command, description: 'run it' });

async function settled($: Engine, clock: ReturnType<typeof mock.clock>, tookMs: number, call: Promise<unknown>) {
  await clock.settle();
  await clock.advance(tookMs);
  return call;
}

describe('the edit gates', () => {
  test('light green when the settings hooks let an edit through, without a toast', async ($, on) => {
    const screen = watchScreen(on);
    settingsGatesAnswer(on, {});
    toolsAnswer(on);

    await edit($, '/repo/src/entities/review.ts');

    expect(screen.statuses.at(-1)).toBe(
      'gates · edit ✓ · commit – · push – · agent – · verify – · lint – · typecheck –',
    );
    expect(screen.toasts).toEqual([]);
  });

  test('light red and toast the gate that blocked the edit', async ($, on) => {
    const screen = watchScreen(on);
    settingsGatesAnswer(on, { deny: BARREL_BLOCK });
    toolsAnswer(on);

    await edit($, '/repo/src/entities/index.ts');

    expect(screen.statuses.at(-1)).toMatch(/edit ✗/);
    expect(screen.toasts).toEqual(['Edit gate blocked in 0s — no-barrel-exports']);
  });
});

describe('the commit gates', () => {
  test('toast the verdict with how long the gates ran', async ($, on) => {
    const screen = watchScreen(on);
    const clock = settingsGatesAnswer(on, {}, 42_000);
    toolsAnswer(on);

    await settled($, clock, 42_000, bash($, 'git commit -m "feat: x"'));

    expect(screen.statuses.at(-1)).toMatch(/commit ✓/);
    expect(screen.toasts).toEqual(['Commit gates passed in 42s']);
  });

  test('name the gate that blocked the commit', async ($, on) => {
    const screen = watchScreen(on);
    const clock = settingsGatesAnswer(on, { deny: TESTS_BLOCK }, 65_000);
    toolsAnswer(on);

    await settled($, clock, 65_000, bash($, 'git commit -m "feat: x"'));

    expect(screen.statuses.at(-1)).toMatch(/commit ✗/);
    expect(screen.toasts).toEqual(['Commit gate blocked in 1m05s — pre-commit-gate']);
  });

  test('grey out a gate that may have run out its timeout', async ($, on) => {
    const screen = watchScreen(on);
    const clock = settingsGatesAnswer(on, {}, 120_000);
    toolsAnswer(on);

    await settled($, clock, 120_000, bash($, 'git commit -m "feat: x"'));

    expect(screen.statuses.at(-1)).toMatch(/commit –/);
    expect(screen.toasts).toEqual(['Commit let through in 2m00s — a gate ran out its timeout']);
  });

  test('say another hook blocked when no gate wrote the block', async ($, on) => {
    const screen = watchScreen(on);
    settingsGatesAnswer(on, { deny: 'a hook of the person blocked this commit' });
    toolsAnswer(on);

    await bash($, 'git commit -m x');

    expect(screen.statuses.at(-1)).toMatch(/commit –/);
    expect(screen.toasts).toEqual(['Commit blocked by another hook in 0s']);
  });
});

describe('the push and agent gates', () => {
  test('light the push gate on a push, and the commit gates stay as they were', async ($, on) => {
    const screen = watchScreen(on);
    settingsGatesAnswer(on, {});
    toolsAnswer(on);

    await bash($, 'git push -u origin feat/x');

    expect(screen.statuses.at(-1)).toMatch(/commit – · push ✓/);
    expect(screen.toasts).toEqual(['Push gates passed in 0s']);
  });

  test('light the spec gate red when an agent is launched without a spec', async ($, on) => {
    const screen = watchScreen(on);
    settingsGatesAnswer(on, {
      deny: 'No spec file referenced in the prompt. Create a spec first with /product-manager.',
    });
    toolsAnswer(on);

    await $.tool.call({ tool: 'Agent', description: 'plan', prompt: 'run feature-planner' });

    expect(screen.statuses.at(-1)).toMatch(/agent ✗/);
    expect(screen.toasts).toEqual(['Agent gate blocked in 0s — require-spec']);
  });

  test('stay dark on a command no gate watches', async ($, on) => {
    const screen = watchScreen(on);
    settingsGatesAnswer(on, {});
    toolsAnswer(on);

    await bash($, 'git status');

    expect(screen.statuses).toEqual([]);
    expect(screen.toasts).toEqual([]);
  });
});

describe('a gate is never held by the mod', () => {
  test('hands the gate verdict on untouched', async ($, on) => {
    watchScreen(on);
    settingsGatesAnswer(on, { deny: BRANCH_BLOCK });
    toolsAnswer(on);

    const ran = await bash($, 'git commit -m x');

    expect(ran.isError).toBe(true);
    expect(ran.text).toContain(BRANCH_BLOCK);
  });

  test("keeps pre-commit-gate's block when the mod itself throws", async ($, on) => {
    settingsGatesAnswer(on, { deny: TESTS_BLOCK });
    toolsAnswer(on);
    on('ui.status', () => {
      throw new Error('no status line');
    });

    const ran = await bash($, 'git commit -m x');

    expect(ran.isError).toBe(true);
    expect(ran.text).toContain(TESTS_BLOCK);
  });

  test('lets the commit through when the mod itself throws', async ($, on) => {
    settingsGatesAnswer(on, {});
    toolsAnswer(on);
    on('ui.status', () => {
      throw new Error('no status line');
    });

    const ran = await bash($, 'git commit -m x');

    expect(ran.deny).toBeUndefined();
    expect(ran.isError).toBeUndefined();
  });
});

describe('manual checks', () => {
  test('light and toast a yarn verify that passed', async ($, on) => {
    const screen = watchScreen(on);
    settingsGatesAnswer(on, {});
    toolsAnswer(on);

    await bash($, 'yarn verify');

    expect(screen.statuses.at(-1)).toMatch(/verify ✓/);
    expect(screen.toasts).toEqual(['yarn verify passed in 0s']);
  });

  test('light red a yarn lint that failed', async ($, on) => {
    const screen = watchScreen(on);
    settingsGatesAnswer(on, {});
    toolsAnswer(on, { isFailed: true });

    await bash($, 'yarn lint');

    expect(screen.statuses.at(-1)).toMatch(/lint ✗/);
    expect(screen.toasts).toEqual(['yarn lint failed in 0s']);
  });

  test('leave a check run in the background alone', async ($, on) => {
    const screen = watchScreen(on);
    settingsGatesAnswer(on, {});
    toolsAnswer(on);

    await $.tool.call({ tool: 'Bash', command: 'yarn verify', run_in_background: true });

    expect(screen.toasts).toEqual([]);
  });
});
