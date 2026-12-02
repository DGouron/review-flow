# Review queue on the frontend foundation — plan

## Status: implemented

Spec: `docs/specs/248-frontend-review-queue.md`. Contract: `docs/plans/244-frontend-clean-architecture-migration.plan.md`, slot contract `docs/plans/247-frontend-app-shell.plan.md`.

## Module `src/frontend/modules/reviewQueue/`

| Layer | Files | Legacy source |
|-------|-------|---------------|
| Entities | `queueSources.ts` (tracked MR, pending review, size block, job, review file), `queueRows.ts` (lane placement), `reviewQueueModel.ts` (filters, sort, pages, counts, concentrations), `queueSession.ts` (reader state), `queueKeyboard.ts`, `liveReview.ts`, `dormantClose.ts`, `projectAliases.ts`, `trackedProject.ts`, `queueActionOutcome.ts`, `reviewQueue.gateway.ts` | `reviewQueue.js`, `queueKeyboard.js`, `liveReviews.js`, `dormantCloseModal.js`, inline state of `index.html` |
| Use cases | `loadQueueSources`, `triageMergeRequests` (follow-up, nudge, park, unpark, sync), `reviewLifecycle` (cancel, mark merged, force launch, pending confirm / dismiss), `closeDormantMergeRequests`, `reviewFiles` | inline `fetch*` and action functions, `sizeBlockPanel.js` |
| Gateways | `mergeRequestTracking.http`, `queueWorkload.http` (pending, size blocks, cancel, remotes), `reviewFiles.http`, `queueEvents.realtime` (shell job feed, `state`, `pending-changed`), `queueDensity.storage` | same endpoints and bodies |
| Presenters / views | `reviewQueue` + `queueRow`, `liveReviews`, `completedReviews`, `queueModals`, `queueNotice` | `reviewQueueView.js`, `liveReviews.js`, `dormantCloseModal.js`, inline renderers |
| Controllers | `reviewQueue` (+ `queueKeyboard`, `queueElements` seams), `liveReviews`, `completedReviews`, `queueModals` | `handleShellAction`, `bindShellEvents`, keydown listener, modals |
| Composition | `reviewQueue.composition.ts`, slot `main/slots/reviewQueue.slot.main.ts` | — |

## Shared pieces (new files)

- `shared/reviewSla/reviewSla.ts` — SLA evaluation, durations, urgency order (owned by this lot).
- `shared/pullRequest/` — `conventionalTitle.ts`, `idleAge.ts`, `nowLanePriority.ts`, `pullRequestRow.ts` (the queue row read-model lot 249 renders).
- `shared/quality/reviewOutcome.ts` — latest verdict + grade of a tracked merge request.
- `shared/format/markdown.ts` — review report markdown.
- `shared/browser/browserDialogs.ts`, `shared/browser/sparkEffects.ts` — `alert` / `confirm` and success sparks.
- `shared/shell/pullRequestDetail.ts` — the seam for lot 249 (`intents.openPullRequestDetail`).

## Shared files edited (additive)

- `shared/shell/viewSlot.ts`: `ShellIntents.openPullRequestDetail`.
- `main/appShell.main.ts`: one more `IntentChannel`.
- `app.html` (own block): `data-action` on the cancel and mark-merged modals.
- `tests/builders/frontend/reviewJobPayload.builder.ts`: `withAgents()`.

## Tests

- Acceptance `src/tests/acceptance/frontend/248-frontend-review-queue.acceptance.test.ts`: one `describe` per spec rule section.
- Units: shared helpers, entities, use cases + notice presenter slice, gateways, controllers through the composed module (`src/tests/helpers/frontend/reviewQueuePage.ts`).
