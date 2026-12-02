import type { RunVerdict } from '../types';

export type TestRunCounts = {
  verdict: RunVerdict;
  passed: number;
  failed: number;
  failedFiles: number;
};

const RUNNER = /(^|[\s;&|(/])vitest(\s|$)/;
const PACKAGE_SCRIPT =
  /\b(yarn|npm|npx|pnpm|bun)(\s+-{1,2}\S+(\s+[^-\s;&|]\S*)?)*\s+(run\s+)?(test(:ci)?|verify|coverage)(\s|$)/;
const ANSI = /\u001b\[[0-9;]*m/g;
const VITEST_TESTS = /^\s*Tests\s+(.*)$/;
const VITEST_FILES = /^\s*Test Files\s+(.*)$/;

export function isTestCommand(command: string): boolean {
  return RUNNER.test(command) || PACKAGE_SCRIPT.test(command);
}

function countOf(summary: string, label: string): number {
  const found = new RegExp(`(\\d+) ${label}`).exec(summary);
  return found ? Number(found[1]) : 0;
}

function verdictOf(hasSummary: boolean, counts: Omit<TestRunCounts, 'verdict'>): RunVerdict {
  if (counts.failed > 0 || counts.failedFiles > 0) return 'red';
  if (hasSummary && counts.passed > 0) return 'green';
  return 'unknown';
}

export function parseTestRun(output: string): TestRunCounts {
  const counts = { passed: 0, failed: 0, failedFiles: 0 };
  let hasSummary = false;
  for (const line of output.replace(ANSI, '').split('\n')) {
    const tests = VITEST_TESTS.exec(line)?.[1];
    if (tests !== undefined) {
      hasSummary = true;
      counts.passed += countOf(tests, 'passed');
      counts.failed += countOf(tests, 'failed');
    }
    const files = VITEST_FILES.exec(line)?.[1];
    if (files !== undefined) {
      hasSummary = true;
      counts.failedFiles += countOf(files, 'failed');
    }
  }
  return { verdict: verdictOf(hasSummary, counts), ...counts };
}
