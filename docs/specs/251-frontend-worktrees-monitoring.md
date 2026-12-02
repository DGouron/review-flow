# Worktrees and monitoring views on the frontend foundation

## Status: implemented

## Context

The master plan (`docs/plans/244-frontend-clean-architecture-migration.plan.md`) migrates the dashboard to `src/frontend`, page by page. Lot 247 migrated the shell of the index page into the preview page `/dashboard/app.html` and left one view slot per wave-3 view. This lot (251) fills the **Worktrees** and **Monitoring** slots (`src/frontend/main/slots/worktrees.slot.main.ts`, `monitoring.slot.main.ts`). The legacy `src/dashboard/index.html` stays the served index page, untouched, until lot 254: no legacy module is deleted here.

Legacy sources: `src/dashboard/modules/worktreeView.js` (SPEC-231, the rendered view), `worktreePanel.js` (SPEC-173: fetch / sweep / cleanup calls, `formatBytes`, metric change detection; its own `renderWorktreeSection` is no longer used by the index page), `monitoringPolling.js`, `monitoringView.js`, `monitoringTranslations.js` (SPEC-234), the worktree / monitoring texts of `shellTranslations.js` and `i18n.js`, and the worktree and monitoring parts of the inline script of `src/dashboard/index.html` (`refreshWorktreeSection`, sweep and cleanup bindings, purge arming, metric animations, `renderMonitoringSection`, `refreshMonitoringSection`, the monitoring poller in `setActiveView`, the refresh button, the static labels).

Backend (unchanged): `GET /api/worktrees`, `POST /api/worktrees/sweep`, `POST /api/worktrees/cleanup`, `POST /api/reviews/cleanup`, `GET /api/monitoring`. The server presenter `worktreePanel.presenter.ts` already computes counts, statuses, degraded rows and their (French) reason labels; the client does not recompute them.

## Rules

### Worktree pool loading

- the pool (`GET /api/worktrees`) is fetched when the slot mounts, then every 5 s whatever the active view (it feeds the navigation badge and the health pill), and again each time the `worktrees` view is shown
- each loaded pool publishes the navigation badge `worktrees` = total count, and the worktree health (active count, total size, degraded count) for the health pill
- a failed load (unreachable server or non-2xx answer) keeps what is shown; when nothing was ever shown it renders `Loading error` (`<div class="card queue-empty">`)
- a language change reloads and re-renders the pool once a pool was loaded

### Worktree pool view (`#worktree-section`)

- the header carries the title `Worktrees` (`<h2 id="i18n-view-worktrees">`), the subtitle, the `Sweep now` button (`data-action="sweep"`, label in `.worktree-sweep-label`) and the purge button (`data-action="purge-reports"`)
- five counters: total, active, idle, stale and disk space (`formatBytes` of the total size), each value tagged `data-metric` (`total`, `active`, `idle`, `stale`, `disk`)
- an empty pool shows `No worktree on disk. The next review creates one.` instead of the table
- otherwise one table row per worktree of every group (`.worktree-row`, `data-status`): `!<mr>` for GitLab or `#<mr>` for GitHub, the subject of the review title when an active review matches the project and the merge request number (conventional prefix removed, first letter upper-cased), else the project path (`tone-none`); the status pill `is-<status>` with its translated label; the size (`—` when unknown); the write age (`<n> min ago`, `<n> h ago`, `<n> days ago`); the path shortened to `…/<last segment>` with the full path as title
- the sweep strip shows the last sweep (`<local date> · <removed> removed · <failures> failed`, or `Never`), the next sweep (`in <h> h <mm> min` or `imminent` once due, the raw value when it is not a date), the report retention (`14 days`) and `No worktree in error` when no worktree is degraded
- degraded worktrees are listed in a `card degraded` section titled `<n> worktree(s) in error`: `#<mr> · <reason label>`, the recommended action and a `Force the cleanup` button carrying `data-platform`, `data-project-path`, `data-mr-number`

### Worktree actions

- `Sweep now` posts `/api/worktrees/sweep`; while it runs the label reads `Sweeping…`, the button carries `worktree-sweep-pending` and further clicks are ignored; a `409` flashes `worktree-sweep-conflict` and any other failure flashes `worktree-sweep-error` for 1.2 s; then the pool reloads with the reveal animation
- `Force the cleanup` posts `/api/worktrees/cleanup` with `{ platform, projectPath, mrNumber }` (ignored when one is missing); while it runs further clicks on that worktree are ignored; any non-2xx answer flashes `worktree-cleanup-failed` on its button for 1.2 s; then the pool reloads with the reveal animation
- a first click on the purge button arms it for 6 s (`Confirm the purge`, class `is-armed`); a click while armed posts `/api/reviews/cleanup`, toasts `<n> report(s) deleted` (success) or `The purge failed` (error, unreachable server included) and disarms; arming, disarming and purging reload the pool

### Worktree animations (motion seam, skipped under `prefers-reduced-motion`)

- a reload "with reveal" (mount, view shown, after a sweep or a cleanup) fades the counters in then the rows, with the vendored anime.js (`vendor/anime.esm.min.js`, loaded lazily)
- a reload whose total, active, idle or stale count changed against the previous loaded pool flashes those counters; the first loaded pool flashes nothing

### Monitoring view (`#view-monitoring`)

- the header shows `Monitoring`, the subtitle and the `Refresh` / `Rafraîchir` button (`#monitoring-refresh-btn`, `data-action="refresh-monitoring"`)
- the snapshot (`GET /api/monitoring`) is polled every 5 s only while the `monitoring` view is shown: showing the view loads at once and starts the poll, leaving it stops the poll; a tick is skipped while a load is still running; the refresh button loads at once
- before the first snapshot the section reads `Measuring…`, or `Server unreachable: the measures are no longer refreshed.` when the load failed; once a snapshot is known a failed load shows that offline notice above the last snapshot
- the server card shows the status (`Operational` with an ok dot, `Degraded` with an error dot), the uptime, the version and the supervisor state with its reason
- the ReviewFlow process card shows `PID <pid>`, the heap gauge (`<used> / <total>`), the resident memory and the CPU (`<n.n> %`, `measuring` before the second sample)
- the host card shows the RAM gauge (`<free> free / <total>`) and the load average (`1 · 5 · 15` with two decimals)
- a gauge fill is `ok` below 65 %, `warn` from 65 %, `danger` from 85 %, its width clamped between 0 and 100 %
- the session table is titled `Active AI sessions (<count> · <engine label>)` with a live dot when a session runs and `Concurrency limit: <n>` from the header capacity; the engine label is the provider / model of the last loaded project configuration (`Anthropic / sonnet-4` before any); each row shows the worktree, the running duration since the session start, then the processes, memory and CPU or `unavailable` when not measured; no session reads `No active review session`; an unavailable listing or unavailable per-process measures show their notice
- durations read `<d> d <h> h`, `<h> h <mm> min`, `<m> min`, `<s> s`, or `—` when unknown
- a language change re-renders the header and the last snapshot without reloading

### Shared pieces

- `formatBytes` (`src/frontend/shared/format/byteSize.ts`): `—` without a value, then `B`, `KB` and `MB` with one decimal, `GB` with two
- the shell publishes the header capacity total (`reviewCapacity` port) and the health pill reads the worktree health (`worktreeHealth` port): the worktrees line reads `<active> active · <size>` plus ` · <n> in error`, tone `warn` when a worktree is degraded (folded into the pill), `ok` otherwise, neutral before the first pool — this replaces lot 247's "the worktrees line stays neutral", which the legacy did feed

## Scenarios

- pool loaded: {pool of 2 worktrees, 1 active} → 5 counters + 2 rows + nav badge `Worktrees 2` + health line `1 active · <size>`
- polling: {slot mounted, 5 s elapse} → `/api/worktrees` fetched again
- view shown: {navigation shows `worktrees`} → `/api/worktrees` fetched + reveal animation
- empty pool: {pool with 0 worktree} → `No worktree on disk. The next review creates one.`
- load failure first: {`/api/worktrees` answers 503 at mount} → `Loading error`
- load failure later: {pool shown, then `/api/worktrees` fails} → pool still shown
- review title: {worktree `acme/api` `!42`, active review `acme/api` 42 `feat(api): add rate limiting`} → row subject `Add rate limiting`
- degraded: {1 degraded worktree} → `1 worktree(s) in error` + `Force the cleanup` + no `No worktree in error` + health line `… · 1 in error` + pill warn
- sweep: {click `sweep`} → POST `/api/worktrees/sweep` + label `Sweeping…` while running + pool reloaded
- sweep conflict: {sweep answers 409} → button `worktree-sweep-conflict` for 1.2 s
- cleanup: {click `force-cleanup` gitlab `acme/api` 42} → POST `/api/worktrees/cleanup` `{ platform: "gitlab", projectPath: "acme/api", mrNumber: 42 }` + pool reloaded
- cleanup refused: {cleanup answers 409} → button `worktree-cleanup-failed` for 1.2 s
- purge arm: {click `purge-reports`} → `Confirm the purge` + `is-armed`; after 6 s → `Purge old reports`
- purge: {armed, click `purge-reports`, server deletes 3} → toast `3 report(s) deleted` (success)
- purge failed: {armed, `/api/reviews/cleanup` unreachable} → toast `The purge failed` (error)
- changed counters: {active count 1 then 2} → flash `active`
- monitoring hidden: {view `queue`} → no `/api/monitoring` call, section `Measuring…`
- monitoring shown: {navigation shows `monitoring`} → snapshot loaded at once then every 5 s
- monitoring left: {monitoring shown then `queue`} → no more `/api/monitoring` call
- monitoring offline first: {`/api/monitoring` fails before any snapshot} → `Server unreachable: the measures are no longer refreshed.`
- monitoring offline later: {snapshot shown then a failed load} → offline notice above the last snapshot
- monitoring refresh: {click `refresh-monitoring`} → `/api/monitoring` fetched
- session title: {1 session, project engine `anthropic` / `opus-4`, capacity 3} → `Active AI sessions (1 · Anthropic / opus-4)` + `Concurrency limit: 3`
- French: {language `fr`} → `Serveur`, `Rafraîchir`, `Sessions IA actives`
