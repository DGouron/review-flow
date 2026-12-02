import type { GateLight, GateLights, GateSite, ManualCheck, SettingsGate } from '../types';

export type Gate = {
  name: SettingsGate;
  site: GateSite;
  timeoutMs: number;
  blockedBy: readonly string[];
};

// Mirrors .claude/settings.json: each gate's site, its "timeout", and the words its script prints
// on a block (scripts/hooks/<name>.sh), read verbatim. A rewording there greys a light out, never
// greens it.
export const GATES: readonly Gate[] = [
  {
    name: 'no-barrel-exports',
    site: 'edit',
    timeoutMs: 5_000,
    blockedBy: ['Barrel exports are forbidden.'],
  },
  {
    name: 'enforce-dependency-rule',
    site: 'edit',
    timeoutMs: 5_000,
    blockedBy: ['Dependency Rule violation in'],
  },
  {
    name: 'enforce-gateway-port-purity',
    site: 'edit',
    timeoutMs: 5_000,
    blockedBy: ['Gateway port violation in'],
  },
  {
    name: 'enforce-presenter-class',
    site: 'edit',
    timeoutMs: 5_000,
    blockedBy: ['Presenter convention violation in'],
  },
  {
    name: 'protect-main-branch',
    site: 'commit',
    timeoutMs: 5_000,
    blockedBy: ['Create a feature branch or use /worktree add'],
  },
  {
    name: 'pre-commit-gate',
    site: 'commit',
    timeoutMs: 120_000,
    blockedBy: ['Tests failed. Fix them before committing.'],
  },
  {
    name: 'verify-spec-updated',
    site: 'commit',
    timeoutMs: 10_000,
    blockedBy: ['Update docs/feature-tracker.md before committing.'],
  },
  {
    name: 'protect-main-push',
    site: 'push',
    timeoutMs: 5_000,
    blockedBy: ['Force push is forbidden.', 'Push to main/master is forbidden.'],
  },
  {
    name: 'require-spec',
    site: 'agent',
    timeoutMs: 10_000,
    blockedBy: [
      'No spec file referenced in the prompt.',
      'Create it first with /product-manager.',
      'Fix it before implementing.',
    ],
  },
];

export const SITES: readonly GateSite[] = ['edit', 'commit', 'push', 'agent'];

export const MANUAL_CHECKS: readonly ManualCheck[] = ['verify', 'lint', 'typecheck'];

export const NO_LIGHTS: GateLights = {
  'no-barrel-exports': 'unknown',
  'enforce-dependency-rule': 'unknown',
  'enforce-gateway-port-purity': 'unknown',
  'enforce-presenter-class': 'unknown',
  'protect-main-branch': 'unknown',
  'pre-commit-gate': 'unknown',
  'verify-spec-updated': 'unknown',
  'protect-main-push': 'unknown',
  'require-spec': 'unknown',
  verify: 'unknown',
  lint: 'unknown',
  typecheck: 'unknown',
};

const EDIT_TOOLS = ['Write', 'Edit'];
const SHELL_SEPARATOR = /&&|\|\||[;|\n]/;
const MANUAL_RUN = /(?:^|[\s;&|(])yarn\s+(?:run\s+)?(verify|lint|typecheck)(?=$|[\s;&|)])/g;

const segmentsOf = (command: string) => command.split(SHELL_SEPARATOR).map((part) => part.trim());

/** The sites a call reaches, as the settings matchers and their `if: Bash(git commit *)` read it. */
export function sitesOf(tool: string, command: string): GateSite[] {
  if (EDIT_TOOLS.includes(tool)) return ['edit'];
  if (tool === 'Agent') return ['agent'];
  if (tool !== 'Bash') return [];
  const segments = segmentsOf(command);
  const sites: GateSite[] = [];
  if (segments.some((segment) => /^git commit(\s|$)/.test(segment))) sites.push('commit');
  if (segments.some((segment) => /^git push(\s|$)/.test(segment))) sites.push('push');
  return sites;
}

export const gatesAt = (site: GateSite) => GATES.filter((gate) => gate.site === site);

/** The gates of a site run side by side: the call lasts as long as the slowest. */
export const siteTimeoutMs = (site: GateSite) =>
  Math.max(...gatesAt(site).map((gate) => gate.timeoutMs));

/** A settings hook that outlasts its timeout lets the call through with no block: that is no pass. */
export function lightOf(gate: Gate, deny: string | undefined, tookMs: number): GateLight {
  if (deny === undefined) return tookMs >= siteTimeoutMs(gate.site) ? 'unknown' : 'pass';
  return gate.blockedBy.some((words) => deny.includes(words)) ? 'fail' : 'unknown';
}

export function siteLight(lights: GateLights, site: GateSite): GateLight {
  const own = gatesAt(site).map((gate) => lights[gate.name]);
  if (own.includes('fail')) return 'fail';
  return own.every((light) => light === 'pass') ? 'pass' : 'unknown';
}

export function manualChecksOf(command: string): ManualCheck[] {
  const named = [...command.matchAll(MANUAL_RUN)].map(([, check]) => check);
  return MANUAL_CHECKS.filter((check) => named.includes(check));
}

/** A failing command that ran several checks does not say which one failed. */
export function manualLight(checks: readonly ManualCheck[], isFailed: boolean): GateLight {
  if (!isFailed) return 'pass';
  return checks.length === 1 ? 'fail' : 'unknown';
}
