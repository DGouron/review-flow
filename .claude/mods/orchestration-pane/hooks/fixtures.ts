import type { PullRequest } from '../types';

/** An orchestration plan as `docs/plans/244-…plan.md` writes it: a decisions table first, then the lots. */
export const MIGRATION_PLAN = `# Frontend Clean Architecture migration — master plan

## Status: planned

## Decisions

| Topic | Decision |
|-------|----------|
| Stack | **TypeScript vanilla + Vite**. |

## Lots

| Spec | Lot | Scope (legacy files) | Base branch | Wave |
|------|-----|----------------------|-------------|------|
| 244 | Foundation | toolchain, \`src/frontend/shared/foundation\` | \`master\` | 1 |
| 255 | Frontend dev harness | \`.claude/\` frontend rules + skill | 244 | 1b |
| 245 | Setup wizard | \`setup.html\` + \`setupWizard*.js\` (5 files) | 244 | 2 |
| 247 | App shell | \`index.html\` shell | 244 | 2 |
| 248 | Review queue | \`reviewQueue*\` | 247 | 3 |
| 254 | Cutover | preview page becomes \`index.html\` | all | 5 |

Cross-lot seams known in advance: \`formatBytes\`.

## Per-lot workflow

1. One session per lot.
`;

export const PLAN_WITHOUT_LOTS = `# A plan with one lot

## Steps

| Step | What |
|------|------|
| 1 | Write the test |
`;

const pull = (overrides: Partial<PullRequest> & Pick<PullRequest, 'number' | 'headRefName'>): PullRequest => ({
  title: `pull request ${overrides.number}`,
  baseRefName: 'master',
  state: 'OPEN',
  mergeable: 'MERGEABLE',
  isDraft: false,
  url: `https://github.com/owner/repository/pull/${overrides.number}`,
  ...overrides,
});

export const FOUNDATION = pull({ number: 503, headRefName: 'refactor/244-frontend-foundation' });
export const DEV_HARNESS = pull({
  number: 504,
  headRefName: 'chore/255-frontend-dev-harness',
  baseRefName: 'refactor/244-frontend-foundation',
});
export const SETUP_WIZARD = pull({
  number: 506,
  headRefName: 'refactor/245-setup-wizard',
  baseRefName: 'refactor/244-frontend-foundation',
  mergeable: 'CONFLICTING',
});
export const APP_SHELL_DRAFT = pull({
  number: 507,
  headRefName: 'refactor/247-app-shell',
  baseRefName: 'refactor/244-frontend-foundation',
  isDraft: true,
});
export const UNRELATED = pull({ number: 502, headRefName: 'fix/501-require-spec-portable-grep' });
export const OLD_CLOSED_FOUNDATION = pull({
  number: 400,
  headRefName: 'refactor/244-first-attempt',
  state: 'CLOSED',
  mergeable: 'UNKNOWN',
});

/** What `gh pr list --json …` prints for the stack, newest first, as it does. */
export const STACK = [APP_SHELL_DRAFT, SETUP_WIZARD, DEV_HARNESS, FOUNDATION, UNRELATED, OLD_CLOSED_FOUNDATION];
