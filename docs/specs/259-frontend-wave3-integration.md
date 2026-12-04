# Wave-3 integration of the frontend views

## Status: implemented

## Context

The master plan (`docs/plans/244-frontend-clean-architecture-migration.plan.md`) migrated the index page views in parallel (wave 3: lots 248 review queue, 250 team, 251 worktrees and monitoring, 252 settings, projects, economics and overview, 253 tribunal) on top of the app shell of lot 247. Each lot ran without the others' code and left its cross-view seams open, listed in its report (`docs/reports/248-…`, `250-…`, `251-…`, `252-…`). This lot (259) wires them so that the preview page `/dashboard/app.html` behaves like the legacy `src/dashboard/index.html` across views. No legacy module is deleted (lot 254 does).

Legacy sources: the inline script of `src/dashboard/index.html` — `lastQueueModel` (read by `buildTeamViewModel`), `showMemberQueue` and the `filter-member` / `filter-member-sla` / `jump-sla-breach` / `jump-dormant-lane` / `jump-scope` actions, `previewSlaBreachCount` (settings immediate impact), the settings save flow (`currentData.dormantThresholdDays`, `currentData.reviewSla`, `renderReviewQueue()`, `refreshHeaderCapacityBadge()`), `purgeOldReports` (`fetchReviewFiles()`), `fetchAvailableRepositories`; `src/dashboard/modules/reviewQueue.js` (`totalSlaBreachCount`, `resolveDormantThresholdDays`).

Backend: unchanged. No new endpoint call: every request below already existed in the legacy page.

## Rules

### Queue rows for the team view

- after each queue render of a project, the review queue publishes every row of every lane, unfiltered, as `{ lane, authorUsername, slaState }` (legacy `lastQueueModel.allRows`); the overview publishes `[]`
- the team view counts them per author, lane and SLA state (lot 250): waiting work, dormant pull requests, SLA breaches

### Focus requests from the team view

- a focus request applies only its set fields; `null` / `false` leave the queue as it is; the queue view is then shown
- `filter-member` (author and lane, legacy `showMemberQueue`): author filter and lane, the selected pull request is cleared (the PR panel falls back to Ember), the page is kept; the team view sends `lane: 'approve'` when the counter carries no lane, like legacy
- `filter-member-sla` (author, SLA breach only): author filter, SLA-breach-only, page 1, selection kept
- `jump-sla-breach`: SLA-breach-only, page 1
- `jump-dormant-lane`: lane `dormant`, page 1
- `jump-scope`: the queue search becomes the scope, page 1

### Settings immediate impact

- while a project is open, the review queue answers the settings dialog how many pull requests of the loaded queue would be past SLA with the drafted SLA target, warning percent and dormant threshold (legacy `buildReviewQueueModel(...).totalSlaBreachCount`: every row of the active SLA lanes in `breach`, whatever the filters)
- on the overview it answers nothing, so the impact line is not shown
- the queue stops answering when it is unmounted

### Settings save

- a settings save (`origin: 'saved'`) applies the saved dormant threshold (`dormantThresholdDays`, 30 when missing or invalid) and SLA (`reviewSlaHours` / `reviewSlaWarningPercent`, 24 h / 75 % when missing or out of range) to the queue at once, without reloading `/api/mr-tracking`, then renders the queue
- the header capacity badge reloads `/api/overview` after a settings save (the max concurrency may have changed)

### Reports purge

- a successful reports purge in the worktrees view reloads the review files of the queue at once (legacy `fetchReviewFiles()`); a failed purge does not

### Repositories payload

- the shell project switcher and the project management / settings modules read the `/api/repositories` answer with one parser (`shared/shell/repositoriesPayload.ts`); behavior unchanged

## Scenarios

- queue rows: {project open, `!12` by alice in `fix` past SLA} → team support tab `1 to fix`, `1 over SLA`
- queue rows on the overview: {project open, then the overview} → published rows `[]`
- member queue: {page 2 of `approve`, `!13` selected, team `filter-member` bob / `fix`} → view `queue`, author bob, lane `fix`, page kept, selection cleared (`clear` sent to the PR panel)
- member queue without lane: {team counter without `data-lane`} → request `lane: 'approve'`
- member SLA: {`!13` selected, team `filter-member-sla` alice} → author alice, breach-only, page 1, selection kept
- scope jump: {team `jump-scope` `checkout`} → queue search `checkout`, page 1, view `queue`
- impact: {project open, `!12` 30 h old, settings opened with a 24 h SLA} → `1 PRs past SLA`; with a 48 h draft → `0 PRs past SLA`
- impact on the overview: {overview, settings notice} → no impact line; the counter answers `null`
- impact unmounted: {queue unmounted} → the counter answers `null`
- saved SLA: {`!12` 30 h old, SLA 24 h, save with `reviewSlaHours: 48`} → the row is no longer past SLA, no extra `/api/mr-tracking`
- saved dormant threshold: {`!12` idle 20 days, threshold 30, save with `dormantThresholdDays: 14`} → `!12` in `dormant`
- capacity after save: {save answering `maxConcurrentReviews` 4, `/api/overview` capacity 4} → badge `/4`, `/api/overview` read once more
- purge: {worktrees purge succeeds} → `/api/reviews?path=…` read once more at once
- purge failed: {purge refused} → review files not reloaded
