# Worktrees and monitoring views — plan

## Status: implemented

Spec: `docs/specs/251-frontend-worktrees-monitoring.md`. Master plan: `docs/plans/244-frontend-clean-architecture-migration.plan.md`. Plug contract: `docs/plans/247-frontend-app-shell.plan.md` § How a lot plugs its view into the shell.

## Steps

1. Shared: `shared/format/byteSize.ts` (`formatBytes`), `shared/browser/worktreePoolMotion.ts` (motion port + anime.js adapter).
2. Acceptance test `src/tests/acceptance/frontend/251-frontend-worktrees-monitoring.acceptance.test.ts` (RED), driven through `mountAppShell` + the real `composeWorktrees` / `composeMonitoring` on the shell ports.
3. Module `worktrees`, inside-out: entities → use cases → presenter → view → gateways → controller → composition.
4. Module `monitoring`, same order.
5. Shell seams (separate commit, additive): `reviewCapacity` (capacity → monitoring) and `worktreeHealth` (worktrees → health pill) in `ShellPorts` / `mountAppShell`, the capacity controller publishing its total, the health pill reading the worktree health.
6. Slots, `app.html` (`data-action="refresh-monitoring"` on `#monitoring-refresh-btn`), acceptance GREEN, `yarn verify`, `yarn build`.

## Layout

```
src/frontend/
├── main/slots/worktrees.slot.main.ts          # composeWorktrees on #worktree-section + anime motion adapter
├── main/slots/monitoring.slot.main.ts         # composeMonitoring on #view-monitoring regions
├── modules/worktrees/
│   ├── worktrees.composition.ts · worktrees.translations.ts
│   ├── entities/        worktreePool.ts (pool, totals, changed metrics, cleanup target), worktreePoolScreen.ts, reviewTitle.ts (conventional subject), worktreePool.gateway.ts
│   ├── usecases/        loadWorktreePool, sweepWorktrees, forceWorktreeCleanup, purgeExpiredReports
│   └── interface-adapters/
│       ├── gateways/    worktreePool.http.gateway.ts, reportRetention.http.gateway.ts, reviewTitles.realtime.gateway.ts (reads the ReviewJobsFeed)
│       ├── presenters/  worktreePool.presenter.ts
│       ├── viewModels/  worktreePool.viewModel.ts
│       ├── views/       worktreePool.view.ts
│       └── controllers/ worktreePool.controller.ts (poll, navigation, actions, transient button states)
├── modules/monitoring/
│   ├── monitoring.composition.ts · monitoring.translations.ts
│   ├── entities/        monitoringSnapshot.ts, monitoringSnapshot.gateway.ts
│   ├── usecases/        refreshMonitoring.usecase.ts (keeps the last snapshot + offline flag)
│   └── interface-adapters/ gateways/monitoringSnapshot.http.gateway.ts, presenters/monitoring.presenter.ts,
│                           viewModels/monitoring.viewModel.ts, views/monitoring.view.ts, controllers/monitoring.controller.ts
└── shared/
    ├── format/byteSize.ts                     # formatBytes (worktrees, monitoring, health pill)
    ├── browser/worktreePoolMotion.ts          # WorktreePoolMotion port + AnimeWorktreePoolMotion
    └── shell/worktreeHealth.ts                # WorktreeHealth + WorktreeHealthPort (seam)
```

## Decisions

| Topic | Decision | Why |
|-------|----------|-----|
| Worktree poll | always on, every 5 s, from mount | legacy `setInterval` at init, independent of the view: it feeds the nav badge and the health pill |
| Monitoring poll | `scheduler.every(5000)` started when `navigation` shows `monitoring`, cancelled when it leaves and on unmount | legacy `createMonitoringPoller` + `setActiveView` |
| Transient button states | sweep running / conflict / error, cleanup in flight / failed, purge armed live in the controller and reach the view model | legacy mutated the button DOM; a state survives the 5 s re-render instead of being lost |
| Review titles | read from the shell `ReviewJobsFeed` (active reviews) | legacy also read the tracked MRs of lot 248, which no port exposes yet (see report) |
| Engine label | last loaded project config, kept across the overview | legacy `currentProjectConfig` is never reset |
| Animations | lazy vendored anime.js behind a port, implemented in `shared/browser`, wired in the slot | parity with SPEC-173 without a new dependency |
| Seams | `reviewCapacity`, `worktreeHealth` added to `ShellPorts` (additive) | parity: legacy monitoring reads the header capacity, legacy health pill reads the worktree pool |
