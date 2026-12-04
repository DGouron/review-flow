import { describe, expect, test } from 'claude-code/testing';

import { FOUNDATION, STACK } from './fixtures';
import { planFilesOf, planNameOf, planPathFor } from './planChoice';
import { problemOf, pullsFrom } from './pulls';

describe('pullsFrom', () => {
  test('reads the list gh prints', () => {
    expect(pullsFrom(JSON.stringify(STACK))).toEqual(STACK);
  });

  test('leaves out an entry of another shape', () => {
    const printed = JSON.stringify([{ number: 'x' }, FOUNDATION]);

    expect(pullsFrom(printed)).toEqual([FOUNDATION]);
  });

  test('is null when gh printed no list', () => {
    expect(pullsFrom('To get started with GitHub CLI, please run: gh auth login')).toBeNull();
    expect(pullsFrom('{"message":"Not Found"}')).toBeNull();
  });
});

describe('problemOf', () => {
  test('is the first line gh wrote on its error stream', () => {
    expect(problemOf(4, '\nTo get started with GitHub CLI, please run:  gh auth login\n')).toBe(
      'To get started with GitHub CLI, please run:  gh auth login',
    );
  });

  test('is the exit code when gh wrote nothing', () => {
    expect(problemOf(1, '')).toBe('gh exited with 1');
  });
});

describe('the plan an argument names', () => {
  const FILES = planFilesOf(['README.md', '257-reviewflow-harness-mods.plan.md', '244-frontend-clean-architecture-migration.plan.md']);

  test('is looked up by spec number in docs/plans/', () => {
    expect(planPathFor('244', '/repository', FILES)).toBe(
      '/repository/docs/plans/244-frontend-clean-architecture-migration.plan.md',
    );
  });

  test('is none for a number no plan file carries', () => {
    expect(planPathFor('999', '/repository', FILES)).toBeNull();
  });

  test('is a path, relative to the checkout unless absolute', () => {
    expect(planPathFor('docs/plans/x.plan.md', '/repository', FILES)).toBe('/repository/docs/plans/x.plan.md');
    expect(planPathFor('/elsewhere/x.plan.md', '/repository', FILES)).toBe('/elsewhere/x.plan.md');
  });

  test('goes by its spec number', () => {
    expect(planNameOf('/repository/docs/plans/244-frontend.plan.md')).toBe('244');
    expect(planNameOf('/repository/notes/orchestration.md')).toBe('orchestration.md');
  });

  test('is one of the plan files named after a spec, in number order', () => {
    expect(FILES).toEqual(['244-frontend-clean-architecture-migration.plan.md', '257-reviewflow-harness-mods.plan.md']);
  });
});
