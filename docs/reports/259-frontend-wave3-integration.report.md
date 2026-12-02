# Wave-3 integration — report

Spec: `docs/specs/259-frontend-wave3-integration.md` (implemented). Plan: `docs/plans/259-frontend-wave3-integration.plan.md`. Seams from reports 248, 250, 251, 252.

## Delivered, item by item

| # | Seam | Status | Where |
|---|------|--------|-------|
| 1 | Queue rows → team counters | done | `ReviewQueueController.render` publishes `queueRowSummariesOf(model.allRows)` (`entities/queueRowSummaries.ts`), `[]` on the overview; published only when the summaries change |
| 2 | `focusReviewQueue` semantics + `search` | done | `QueueSession.focus`: `null` / `false` leave a filter; author + lane = member queue (selection cleared, page kept); other jumps page 1; `search` fills the queue search. Lot 250 already sends `lane: 'approve'` for a `filter-member` without lane (`teamView.controller.ts`): no change on that side |
| 3 | Settings SLA impact | done | the queue `provide`s `previewSlaBreachCount` on mount (unregistered on unmount): `withSlaPolicy(tracking, slaPolicyOf(draft))` → `buildReviewQueueModel(...).totalSlaBreachCount` (new model field, legacy name); `null` on the overview |
| 4 | Saved SLA / dormant settings | done | `origin: 'saved'` → `savedSlaPolicyOf(config.rawConfig)` applied to the tracking (`entities/slaPolicy.ts`), queue rendered, no `/api/mr-tracking` reload |
| 5 | Capacity badge after a save | done | `CapacityController` also refreshes on a `loaded` / `saved` selection |
| 6 | Review files after a purge | done | new intent `ShellIntents.reviewFilesChanged` (`{ cause: 'reportsPurged' }`): the worktrees controller requests it after a successful purge, the completed reviews controller reloads the review files |
| 7 | `/api/repositories` parser duplicate | done | the shell `RepositoriesHttpGateway` uses `parseRepositoriesPayload` |

The PR panel `panelTab = 'ember'` of legacy `showMemberQueue` is carried by the existing `clear` request: legacy shows the PR tab only with a selected row and every selection sets `pr`, so nothing else is visible.

## Verification

- Acceptance test `src/tests/acceptance/frontend/259-frontend-wave3-integration.acceptance.test.ts`: 14 scenarios through the real `mountAppShell` with the real review queue, team, settings and worktrees compositions on its ports (`src/tests/helpers/frontend/wave3IntegrationPage.ts`). RED before the code (9 failing), GREEN after.
- Unit tests: `queueState.test.ts` (focus), `reviewQueueModel.test.ts` (`totalSlaBreachCount`), `slaPolicy.test.ts`, `reviewQueue.controller.test.ts` (shell seams), `queuePanels.controller.test.ts` (purge reload), `worktreePool.controller.test.ts` (purge request), `capacity.controller.test.ts` (save refresh).
- `yarn verify`: typecheck (3 programs) + lint (0 errors) + format + **836 test files / 6776 tests passed**.
- `yarn build`: green (`assets/app-<hash>.js` 386 kB, 104 kB gzip).
- Not verified in a real browser session (no browser available to the lot).

## Files of other lots edited

| File | Change |
|------|--------|
| `shared/shell/viewSlot.ts` | `ReviewFilesChange` type + `ShellIntents.reviewFilesChanged` (additive, inserted after `focusReviewQueue`) |
| `main/appShell.main.ts` | `reviewFilesChanged: new IntentChannel()` (one line) |
| `modules/reviewQueue/…` | composition: `reviewQueueRows`, `slaImpactPreview` dependencies (the slot spreads `ports`, so `reviewQueue.slot.main.ts` is untouched); controller, completed reviews controller, session, model; new entities `slaPolicy.ts`, `queueRowSummaries.ts` |
| `modules/worktrees/…` | composition takes `intents: Pick<ShellIntents, 'reviewFilesChanged'>`; controller requests it after a purge |
| `main/slots/worktrees.slot.main.ts` | `intents: ports.intents` |
| `modules/capacity/…/capacity.controller.ts` | refresh on a settings save |
| `modules/projectSelection/…/repositories.http.gateway.ts` | shared parser |
| Test kit | `reviewQueuePage.ts` (new `fakeReviewQueueRegions()` export, new ports), `settingsOverviewPage.ts` (`fakeSettingsDialog` exported), `StubProjectSelection.save`, `ProjectConfigBuilder.withRawConfig`, `ProjectConfigPayloadBuilder.withDormantThresholdDays` |

No foundation file edited. No new `src/frontend/shared/` file.

## Deviations

- Row summaries are published only when they change (the queue renders on every status poll); the team view sees the same values.
- Legacy `previewSlaBreachCount` also answered `null` before the first `/api/status` (`!currentData`); not reproduced (not observable once the page is up).

## Legacy bugs noticed (kept)

- `jump-dormant-lane` sets the lane without disarming an armed nudge (the lane tab click does); kept.
- `showMemberQueue` with an empty `data-author` cleared the author filter (`author || null`); unreachable from the team view, which always carries an author.

## What later lots must know

- **249**: `reviewQueue.slot.main.ts` untouched; `reviewQueue.composition.ts` gained two dependency lines and one controller argument. `reviewQueuePage.ts` now builds its regions through `fakeReviewQueueRegions()`.
- **254**: `repositoriesPayload.ts` is now the only parser of `/api/repositories`; the integration helper `wave3IntegrationPage.ts` is a ready base for a cutover smoke test of `app.html`.
