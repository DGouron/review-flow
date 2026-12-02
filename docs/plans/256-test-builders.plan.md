# Test builders — plan

## Status: implemented

Spec: `docs/specs/256-test-builders.md`. Base class: `src/tests/builders/entityBuilder.ts` (SPEC-244).

## Approach

1. Each builder mirrors its factory (simple ones generated from a throwaway field list, the others written by hand): same defaults in `super({...})`, one `withX()` per override key actually used by a call site, a named `withX()` per factory preset.
2. Call sites are migrated by a throwaway TypeScript-AST codemod (kept outside the repository): `XFactory.method({ a: 1, b })` → `new XBuilder()<preset>.withA(1).withB(b).build()`, `{ a: undefined }` → `.withoutA()`, `list([...])` → array of builds, imports rewritten to `@/tests/builders/<subject>.builder.js`.
3. Call sites the codemod cannot rewrite (spread overrides, `ReturnType<typeof XFactory.create>`, conditional overrides) are migrated by hand.
4. After each batch: `oxfmt`, `tsc` (root + frontend tests config, which includes `src/tests/builders/**`), `oxlint`, the affected tests, then the converted factories are deleted and the batch is committed.

## Batches

| Batch | Factories |
|-------|-----------|
| 1 — small value objects & setup | diffStats, changedFiles, routingPolicy, budgetConfig, aiProvider, agentPreset, emberMessage, emberMemory, sessionCompletion, stepOutcome, setupInput, setupState, projectContext, projectConcurrencyCap, pidFileContent, config |
| 2 — review execution | reviewJob, jobRecord, pendingReviewRequest, reviewContext, roleSessionJob, roleSessionJobFile, claudeSession, tokenUsage, projectConfig, repositoryConfig |
| 3 — platform payloads | gitHubEvent, gitLabEvent, webhookEvent, githubApiResponse, gitlabApiResponse, hookRangesSnapshot, transportContext, reviewRequestOverview, reviewBrief |
| 4 — statistics & insights | projectStats, projectStatsApiResponse, persistedInsightsData, developerInsight, teamInsight, recentReviewFile, reviewEvent, teamIntelligence (non-dashboard call sites), tribunalHearing (non-dashboard call sites) |
| 5 — tracking, monitoring, wizard | trackedMr, monitoring, lastSweepSummary, worktreeHealth, packageVersion, wizardStreamEvent |
| 6 — wrap-up | factory self-tests moved to `src/tests/units/builders/`, report, spec `implemented` |

## Exceptions

- `src/tests/units/dashboard/**` and `src/tests/**/frontend/**` untouched.
- `teamIntelligence.factory.ts` and `tribunalHearing.factory.ts` kept (dashboard tests import them; lot 254 deletes them).

## Baseline

`yarn test:ci` before the lot: 679 test files, 5672 tests.
