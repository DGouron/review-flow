import { describe, expect, test } from 'claude-code/testing';

import { isTestCommand, parseTestRun } from './testRun';

const VITEST_RED = [
  ' ✓ src/tests/units/entities/reviewContext.test.ts (3 tests) 5ms',
  ' ❯ src/tests/units/usecases/trackAssignment.usecase.test.ts (2 tests | 1 failed) 7ms',
  '',
  ' Test Files  1 failed | 1 passed (2)',
  '      Tests  1 failed | 4 passed (5)',
  '   Start at  10:00:00',
  '   Duration  1.20s',
].join('\n');

const VITEST_GREEN_COLOURED = [
  '\u001b[2m Test Files \u001b[22m \u001b[1m\u001b[32m3 passed\u001b[39m\u001b[22m\u001b[90m (3)\u001b[39m',
  '\u001b[2m      Tests \u001b[22m \u001b[1m\u001b[32m12 passed\u001b[39m\u001b[22m | \u001b[33m1 skipped\u001b[39m\u001b[90m (13)\u001b[39m',
].join('\n');

const VITEST_IMPORT_BROKEN = [
  ' FAIL  src/tests/units/usecases/cancelReview.usecase.test.ts',
  "Error: Cannot find module '@/usecases/cancelReview.usecase.js'",
  ' Test Files  1 failed (1)',
  '      Tests  no tests',
].join('\n');

const TYPECHECK_FAILED = "src/main/routes.ts(12,3): error TS2322: Type 'string' is not assignable";

describe('parseTestRun', () => {
  test('reads a vitest summary with a failing test as red', () => {
    expect(parseTestRun(VITEST_RED)).toEqual({ verdict: 'red', passed: 4, failed: 1, failedFiles: 1 });
  });

  test('reads a coloured vitest summary with every test passing as green', () => {
    expect(parseTestRun(VITEST_GREEN_COLOURED)).toEqual({
      verdict: 'green',
      passed: 12,
      failed: 0,
      failedFiles: 0,
    });
  });

  test('reads a vitest file that failed to load as red, with no test counted', () => {
    expect(parseTestRun(VITEST_IMPORT_BROKEN)).toEqual({
      verdict: 'red',
      passed: 0,
      failed: 0,
      failedFiles: 1,
    });
  });

  test('says unknown when yarn verify stops before the tests run', () => {
    expect(parseTestRun(TYPECHECK_FAILED).verdict).toBe('unknown');
  });

  test('says unknown when the output holds no summary', () => {
    expect(parseTestRun('sh: vitest: command not found').verdict).toBe('unknown');
  });
});

describe('isTestCommand', () => {
  test('recognises the ways this repository runs its tests', () => {
    const commands = [
      'yarn test',
      'yarn test:ci',
      'yarn test:ci src/tests/units/entities',
      'yarn verify',
      'yarn coverage',
      'yarn run test:ci',
      'npx vitest run src/tests/units',
      'vitest --run',
      './node_modules/.bin/vitest run',
      'cd /repo && yarn verify 2>&1 | tail -20',
    ];
    expect(commands.filter(isTestCommand)).toEqual(commands);
  });

  test('leaves other commands alone', () => {
    const commands = [
      'yarn lint',
      'yarn typecheck',
      'git status',
      'cat vitest.config.ts',
      'yarn build',
      'yarn test:mutation',
    ];
    expect(commands.filter(isTestCommand)).toEqual([]);
  });
});
