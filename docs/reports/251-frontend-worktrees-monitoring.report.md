# Worktrees and monitoring views — report

Spec: `docs/specs/251-frontend-worktrees-monitoring.md` (implemented). Plan: `docs/plans/251-frontend-worktrees-monitoring.plan.md`. Plug contract: `docs/plans/247-frontend-app-shell.plan.md`.

## Delivered

- **Module `worktrees`** (`src/frontend/modules/worktrees/`): pool loading (always-on 5 s poll + reload when the view is shown), view (`#worktree-section`: header with sweep and purge, counters, table, sweep strip, degraded worktrees), sweep, forced cleanup, two-step purge, button states (running / conflict / error / refused / armed) held as state, nav badge and worktree health publication, reveal and change-flash animations through a motion port.
- **Module `monitoring`** (`src/frontend/modules/monitoring/`): header texts, `Measuring…` / offline states, server, process, host and session cards, 5 s poll only while the `monitoring` view is shown (`scheduler.every`, cancelled on leave and unmount), refresh button.
- **Slots**: `main/slots/worktrees.slot.main.ts` (anime.js adapter loaded from `vendor/anime.esm.min.js` relative to the page, reduced-motion read once), `main/slots/monitoring.slot.main.ts`.
- **`app.html`** (own block only): `data-action="refresh-monitoring"` on `#monitoring-refresh-btn`.
- **Shell seams** (separate commit, additive — see below): `reviewCapacity` and `worktreeHealth` ports.

## Verification

- `yarn verify`: typecheck (3 programs) + lint (0 errors) + format + **773 test files / 6207 tests passed**.
- `yarn build`: green (`app-<hash>.js` 118 kB, 32 kB gzip); the bundle keeps the anime.js URL as a runtime import (`vendor/anime.esm.min.js`, served by `copyAssets`).
- Coverage of the new code (frontend tests): 96.8 % statements, 94.3 % branches, 99.3 % functions, 98.1 % lines (uncovered: exhaustive `never` branches of the views).
- Acceptance test `src/tests/acceptance/frontend/251-frontend-worktrees-monitoring.acceptance.test.ts`: 24 scenarios through the real `mountAppShell` + `composeWorktrees` / `composeMonitoring` on the shell ports, a fake server and `ManualScheduler`.
- Not verified in a real browser session (no browser available to the lot).
- Process note: the acceptance test was written after the module skeletons, not strictly before (it passed at its first run).

## Parity checklist

| Legacy behavior | Where now |
|-----------------|-----------|
| `refreshWorktreeSection` at init + `setInterval` 5 s, refresh with animation on `setActiveView('worktrees')` | `WorktreePoolController.mount` (`scheduler.every`, `navigation.subscribe`) |
| `worktreeHealth` → health pill line (`<n> active · <disk>`, `· <n> in error`, warn tone) | `worktreeHealth` port → `systemHealth` |
| nav badge `lastWorktreePool.totalCount` | `navigationBadges.publish({ worktrees })` |
| `Loading error` only when the section is empty | presenter `kind: 'error'` rendered only while no pool was ever loaded |
| language change re-renders when a pool exists (with a fetch) | `language.subscribe` → reload when `pool !== null` |
| `renderWorktreeViewHtml` (header, counters, table, sweep strip, degraded) | `WorktreePoolPresenter` + `worktreePool.view.ts` (same markup, ids, classes) |
| `worktreeTitleOf` (conventional subject) | `ReviewTitlesRealtimeGateway` + `worktreeSubject` — active reviews only (see deviations) |
| sweep button (busy guard, `Sweeping…`, `worktree-sweep-pending`, conflict / error 1.2 s, reload with animation) | `runSweep` + sweep state |
| force cleanup (data attributes, busy guard, `worktree-cleanup-failed` 1.2 s, reload with animation) | `runCleanup` + refused set |
| purge (arm 6 s, confirm, `/api/reviews/cleanup`, toasts, reload) | `pressPurge` / `purge` + `presentPurgeOutcome` |
| `animateWorktreeMetrics`, `flashChangedMetrics`, `loadAnimeApi`, reduced motion | `shared/browser/worktreePoolMotion.ts` |
| `createMonitoringPoller` (immediate tick, 5 s, skip while refreshing), start / stop in `setActiveView` | `MonitoringController` |
| `renderMonitoringSection` (`Measuring…`, offline notice above the snapshot) | `MonitoringPresenter.present` + `monitoring.view.ts` |
| `buildMonitoringViewModel` / `renderMonitoringViewHtml` | `MonitoringPresenter` + `monitoring.view.ts` |
| `activeEngineLabel()` (last loaded config, never reset) | `MonitoringController.rememberEngine` |
| `lastHeaderCapacityVm.totalCapacity \|\| null` | `reviewCapacity` port |
| `renderStaticLabels` monitoring texts (`Refresh` / `Rafraîchir`) | `MonitoringPresenter.presentHeader` |

Translations: `worktrees.translations.ts` (legacy `worktree.*`, `shell.view.worktrees`, `queue.age.days`, `error.loading`, `i18n.js` status labels) and `monitoring.translations.ts` (legacy `monitoringTranslations.js` keys the view reads, plus `monitoring.view.title` and `monitoring.refresh`). Unused legacy keys (`monitoring.server.status`, `monitoring.server.aiEngine`, `monitoring.process.heapTotal`, `monitoring.host.freeMemory` / `totalMemory`, `worktree.purge.running`, SPEC-173 panel keys) were not migrated.

## Shared pieces added to `src/frontend/shared/`

| Path | Purpose |
|------|---------|
| `shared/format/byteSize.ts` | `formatBytes` (worktrees, monitoring, health pill) |
| `shared/browser/worktreePoolMotion.ts` | `WorktreePoolMotion` port + `AnimeWorktreePoolMotion` (lazy vendored anime.js) |
| `shared/shell/worktreeHealth.ts` | `WorktreeHealth`, `WorktreeHealthPort`, `PublishedWorktreeHealth` (seam) |

## Files of other lots edited (additive, commit `feat seams`)

| File | Change |
|------|--------|
| `shared/shell/viewSlot.ts` | `ShellPorts` + `reviewCapacity: ReadableValue<number>`, `worktreeHealth: WorktreeHealthPort` |
| `main/appShell.main.ts` | creates both values, hands `reviewCapacity` to `composeCapacity` and `worktreeHealth` to `composeSystemHealth`, exposes them in `ports` |
| `modules/capacity` (composition, controller) | publishes the loaded total into `totalCapacity` |
| `modules/systemHealth` (entity, presenter, controller, composition, translations) | reads the worktree health: tone `ok` / `warn` (folded into the pill), value `<n> active · <size>` + `· <n> in error`; 2 new keys per language |
| their tests (capacity, systemHealth ×4) | new dependency wired, 4 new tests |

No foundation file edited.

## Deviations

- **Health pill worktrees line**: lot 247's spec says the legacy never feeds it; the legacy does (`refreshWorktreeSection` sets `worktreeHealth` then `renderHealth()`). This lot restores the legacy behavior through the `worktreeHealth` seam; lot 247's spec line is now outdated (not edited: not this lot's file).
- **Review titles**: legacy `worktreeTitleOf` also read the tracked MRs (`pendingFix`, `pendingApproval`, `parked` of `/api/mr-tracking`, lot 248). No port exposes them; rows of tracked-but-not-running MRs show the project path instead of the title until a seam exists.
- **Purge success**: legacy then called `fetchReviewFiles()` (lot 248's review files). No port exists; the queue's review files refresh on their own 30 s poll.
- **Button states as state**: legacy mutated the button DOM (and lost the flash when a poll re-rendered within 1.2 s); here the state is rendered, so a flash survives a re-render. Same classes and texts.
- **Start-up fetch**: legacy fetched `/api/worktrees` twice at start when the stored view was `worktrees` (init + `setActiveView`); here once.
- **Unreachable sweep / cleanup**: legacy let the rejection escape (console error) and showed no flash; here the use case answers `unreachable`, no flash, no console error.
- **Monitoring fetch**: legacy passed `{ cache: 'no-store' }`; the foundation `HttpClient` has no cache option. The server already answers `cache-control: no-store`.
- **Monitoring icons refresh**: legacy called `refreshIcons()` after a render; the monitoring markup has no Lucide icon, so it is dropped.

## Legacy bugs noticed (not fixed)

- `worktreePanel.presenter.ts` (server) words degraded reasons and the recommended action in French only (`Lock git orphelin depuis 3h`, `Cleanup forcé recommandé`): the English dashboard shows French text there.
- The worktree view formats the last sweep with `toLocaleString()` (browser locale, not the dashboard language).
- `worktreePanel.js` still exports the SPEC-173 `renderWorktreeSection` / `renderDegradedAlerts` / empty state, unused by the index page (dead code for lot 254), and `src/dashboard/modules/i18n.js` keeps the matching `worktree.*` keys.
- Legacy `monitoringView.js` computes `gauges.hostUsed` and never renders it.

## Seams left for other lots

- **Lot 248 / 254**: a tracked merge requests read port (titles of `pendingFix` / `pendingApproval` / `parked`) for the worktree row subjects, and a "review files changed" signal so a purge refreshes the queue's review files at once.
- **Lot 254**: delete `worktreePanel.js`, `worktreeView.js`, `monitoringPolling.js`, `monitoringView.js`, `monitoringTranslations.js`, their tests and keys, and the inline script parts; the vendored `vendor/anime.esm.min.js` must stay served (the new slot loads it).
