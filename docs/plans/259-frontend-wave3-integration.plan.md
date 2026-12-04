# Wave-3 integration — plan

## Status: implemented

Spec: `docs/specs/259-frontend-wave3-integration.md`. Master plan: `docs/plans/244-frontend-clean-architecture-migration.plan.md`. Plug contract: `docs/plans/247-frontend-app-shell.plan.md`. Seams: reports 248, 250, 251, 252.

## Steps

1. Acceptance test `src/tests/acceptance/frontend/259-frontend-wave3-integration.acceptance.test.ts` (RED) on a new helper `src/tests/helpers/frontend/wave3IntegrationPage.ts`: the real `mountAppShell` with the real review queue, team, settings and worktrees compositions mounted on its ports.
2. Review queue entities: `totalSlaBreachCount` in `ReviewQueueModel`; `entities/slaPolicy.ts` (draft / saved config → dormant threshold + SLA, applied to the tracking); `QueueSession.focus` with the full legacy semantics (`search`, member queue keeps the page and clears the selection).
3. `ReviewQueueController`: publishes the row summaries (deduplicated), provides the SLA breach counter, applies the saved SLA policy on `origin: 'saved'`.
4. `CompletedReviewsController`: reloads the review files on the new `reviewFilesChanged` intent; `WorktreePoolController` requests it after a successful purge.
5. `CapacityController`: reloads on a `saved` project selection.
6. Shell (additive): `ShellIntents.reviewFilesChanged` in `viewSlot.ts`, instantiated in `appShell.main.ts`; the worktrees slot hands it over.
7. `RepositoriesHttpGateway` (shell) parses with `parseRepositoriesPayload`.
8. Acceptance GREEN, `yarn verify`, `yarn build`, master plan row, report.

## Files

| File | Change |
|------|--------|
| `modules/reviewQueue/entities/reviewQueueModel.ts` | `totalSlaBreachCount` |
| `modules/reviewQueue/entities/slaPolicy.ts` | new: `slaPolicyOf`, `savedSlaPolicyOf`, `withSlaPolicy` |
| `modules/reviewQueue/entities/queueSession.ts` | `focus` semantics |
| `modules/reviewQueue/interface-adapters/controllers/reviewQueue.controller.ts` | rows publication, breach counter, saved policy |
| `modules/reviewQueue/interface-adapters/controllers/completedReviews.controller.ts` | reload on `reviewFilesChanged` |
| `modules/reviewQueue/reviewQueue.composition.ts` | `reviewQueueRows`, `slaImpactPreview` dependencies |
| `modules/worktrees/…/worktreePool.controller.ts`, `worktrees.composition.ts` | `reviewFilesChanged` request after a purge |
| `modules/capacity/…/capacity.controller.ts` | refresh on `saved` |
| `modules/projectSelection/…/repositories.http.gateway.ts` | shared parser |
| `shared/shell/viewSlot.ts`, `main/appShell.main.ts` | `reviewFilesChanged` intent (additive) |
| `main/slots/worktrees.slot.main.ts` | hands the intent over |

`main/slots/reviewQueue.slot.main.ts` is untouched: it spreads `ports` into `composeReviewQueue`, so the new dependencies arrive without editing it (lot 249 edits it in parallel).

## Decisions

- The selection cleared by a member focus reaches the PR panel as the existing `clear` request; the legacy `panelTab = 'ember'` has no other visible effect (legacy shows the PR tab only with a selected row, and every selection sets `pr`).
- Row summaries are published only when they change (the queue renders on every status poll); the team view reads the same values.
- The purge seam is an intent channel (`reviewFilesChanged`), like the other one-shot cross-view requests; its payload names the cause.
