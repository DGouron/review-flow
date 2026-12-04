import { describe, expect, test } from 'claude-code/testing';

import { GATES, gatesAt, lightOf, manualChecksOf, manualLight, NO_LIGHTS, siteLight, sitesOf } from './gates';
import { duration, siteToast, statusLine } from './present';

function gate(name: string) {
  const found = GATES.find((each) => each.name === name);
  if (found === undefined) throw new Error(`no gate named ${name}`);
  return found;
}

describe('sitesOf', () => {
  test('reads an edit or a write as the edit site', () => {
    expect(sitesOf('Edit', '')).toEqual(['edit']);
    expect(sitesOf('Write', '')).toEqual(['edit']);
  });

  test('reads a commit and a push, even chained after another command', () => {
    expect(sitesOf('Bash', 'git commit -m "feat: x"')).toEqual(['commit']);
    expect(sitesOf('Bash', 'git add . && git commit -m x && git push -u origin feat/x')).toEqual([
      'commit',
      'push',
    ]);
  });

  test('reads no site in a command that only mentions git commit', () => {
    expect(sitesOf('Bash', 'echo "run git commit later"')).toEqual([]);
    expect(sitesOf('Bash', 'git status')).toEqual([]);
  });

  test('reads an agent launch as the agent site, and nothing on other tools', () => {
    expect(sitesOf('Agent', '')).toEqual(['agent']);
    expect(sitesOf('Read', '')).toEqual([]);
  });
});

describe('lightOf', () => {
  test('passes a gate the call went through', () => {
    expect(lightOf(gate('pre-commit-gate'), undefined, 40_000)).toBe('pass');
  });

  test('fails the gate whose own words are in the block', () => {
    expect(lightOf(gate('pre-commit-gate'), 'Tests failed. Fix them before committing.', 9_000)).toBe(
      'fail',
    );
  });

  test('cannot tell for a gate whose words are not in the block', () => {
    expect(lightOf(gate('protect-main-branch'), 'Tests failed. Fix them before committing.', 9_000)).toBe(
      'unknown',
    );
  });

  test('passes a quick gate while a slower one of its site is still running', () => {
    expect(lightOf(gate('protect-main-branch'), undefined, 40_000)).toBe('pass');
  });

  test('cannot tell once the site ran as long as its slowest timeout', () => {
    expect(lightOf(gate('pre-commit-gate'), undefined, 120_000)).toBe('unknown');
    expect(lightOf(gate('protect-main-branch'), undefined, 120_000)).toBe('unknown');
  });
});

describe('siteLight', () => {
  test('is red as soon as one gate of the site failed', () => {
    expect(siteLight({ ...NO_LIGHTS, 'pre-commit-gate': 'fail' }, 'commit')).toBe('fail');
  });

  test('is green only when every gate of the site passed', () => {
    const passed = Object.fromEntries(gatesAt('commit').map(({ name }) => [name, 'pass']));
    expect(siteLight({ ...NO_LIGHTS, ...passed }, 'commit')).toBe('pass');
    expect(siteLight({ ...NO_LIGHTS, 'pre-commit-gate': 'pass' }, 'commit')).toBe('unknown');
  });
});

describe('manual checks', () => {
  test('reads yarn verify, lint and typecheck, not lint:fix', () => {
    expect(manualChecksOf('yarn verify')).toEqual(['verify']);
    expect(manualChecksOf('yarn lint && yarn typecheck')).toEqual(['lint', 'typecheck']);
    expect(manualChecksOf('yarn lint:fix')).toEqual([]);
    expect(manualChecksOf('yarn test:ci')).toEqual([]);
  });

  test('does not blame one check when a command running several failed', () => {
    expect(manualLight(['lint'], true)).toBe('fail');
    expect(manualLight(['lint', 'typecheck'], true)).toBe('unknown');
    expect(manualLight(['lint', 'typecheck'], false)).toBe('pass');
  });
});

describe('what is shown', () => {
  test('the status line lights each site and each manual check', () => {
    expect(statusLine({ ...NO_LIGHTS, verify: 'pass', 'require-spec': 'fail' })).toBe(
      'gates · edit – · commit – · push – · agent ✗ · verify ✓ · lint – · typecheck –',
    );
  });

  test('durations read in seconds, then minutes', () => {
    expect(duration(42_000)).toBe('42s');
    expect(duration(125_000)).toBe('2m05s');
  });

  test('a clean edit toasts nothing', () => {
    const readings = gatesAt('edit').map((each) => ({ gate: each, light: 'pass' as const }));
    expect(siteToast({ site: 'edit', readings, isDenied: false, tookMs: 300 })).toBeNull();
  });
});
