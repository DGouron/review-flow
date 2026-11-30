# Park or close dormant pull requests to keep the active queue clean

## Status: implemented

## Context

In active teams, individual developers sometimes keep 20 to 30 old pull requests open "just in case" they finish them someday. Those long-inactive pull requests clutter the review queue, distort backlog metrics, and create friction when reviewers want a clean queue without destroying a colleague's work. This spec introduces a configurable dormant threshold, non-destructive local parking (excluding parked items from active queues and SLA), and an explicit, polite batch-close option on the platform that preserves remote Git branches.

## Rules

### Dormant threshold and detection

- each project has a configurable dormant inactivity threshold in days (default `30`, allowed values `14`, `30`, `45`, `60`), editable in project Settings
- any open tracked pull request with no activity beyond the project's dormant threshold moves into the `Dormantes` lane (unless already parked)
- when a single author has 5 or more dormant pull requests in the active project, the `Dormantes` lane displays a contextual summary banner naming the author and count, with one-click actions to filter by that author, park all of their dormant pull requests locally, or open the batch-close confirmation dialog

### Local parking (non-destructive)

- a reviewer can park a pull request individually from its row, in bulk from the selection bar, or by author from the dormant concentration banner or developer detail sheet
- parked pull requests move to a dedicated `Parquées` lane, are excluded from active lanes (`approve`, `fix`, `review`, `dormant`) and SLA breach counts, and trigger no write call on GitHub or GitLab
- a reviewer can unpark any parked pull request to return it to the queue
- if new platform activity arrives for a parked pull request (new push, new review event, or reopened review), ReviewFlow automatically unparks it and places it back in its corresponding active lane
- every parking action offers an immediate undo affordance in the confirmation toast

### Polite platform closing (explicit opt-in)

- closing dormant pull requests on GitHub or GitLab is strictly manual and requires an explicit confirmation modal listing the target author, pull request count, and repository
- the confirmation modal includes an editable comment pre-filled in the dashboard language explaining that the pull request is being closed due to inactivity while the Git branch remains intact and can be reopened at any time
- on confirmation, ReviewFlow posts the comment and closes each selected pull request on the platform without deleting its remote branch
- if closing fails for one or more pull requests, ReviewFlow leaves the failed ones in `Dormantes`, reports how many succeeded, and shows the French error message: `Impossible de fermer certaines pull requests sur la plateforme`

### Team visibility

- the `Équipe` view displays each developer's current dormant pull request count alongside their review quality metrics
- clicking a developer's dormant counter jumps directly to the `Dormantes` lane filtered on that author

## Scenarios

- configurable dormant threshold: {project dormant threshold set to 14 days, PR idle 18 days} → PR appears in `Dormantes` instead of active lanes
- park single PR: {dormant PR #4801, reviewer clicks `Parquer`} → moves to `Parquées`, removed from `Dormantes`, no platform API call made
- undo park: {PR #4801 just parked, reviewer clicks `Annuler` in toast} → PR #4801 restored to `Dormantes`
- auto-unpark on activity: {PR #4801 parked, author pushes new commit} → PR #4801 automatically unparked and placed in active lane
- concentration banner: {author `@thomas` has 12 dormant PRs on active project} → banner shown in `Dormantes` with `Parquer (12)` and `Fermer sur GitHub/GitLab`
- no banner below threshold: {author `@alice` has 3 dormant PRs} → no concentration banner shown
- bulk park by author: {`@thomas` has 12 dormant PRs, reviewer clicks `Parquer ses 12 PR`} → all 12 moved to `Parquées`, 0 platform calls, undo available
- polite batch close: {reviewer confirms closing 2 dormant PRs with custom message} → comment posted and both PRs closed on platform, branches untouched
- partial close failure: {2 PRs selected for close, platform rejects 1} → 1 closed, 1 kept in `Dormantes`, displays `Impossible de fermer certaines pull requests sur la plateforme`
- team dormant jump: {`@thomas` card in `Équipe` shows `12 dormantes`, reviewer clicks it} → switches to `Reviews` view, `Dormantes` lane, filtered by `@thomas`

## Out of Scope

- automatic scheduled closing of stale pull requests without human confirmation
- deleting remote or local Git branches when closing pull requests
- backfilling missing GitLab merge request authors from historical records

## Glossary

| Term | Definition |
|------|------------|
| parked (parquée) | A tracked pull request hidden locally from active lanes and SLA tracking without altering its state on GitHub or GitLab |
| dormant concentration | Five or more dormant pull requests belonging to the same author within a single project |
| polite close | Closing an inactive pull request on the platform with an explanatory comment while preserving its Git branch |

## Implementation

- **Plan**: [238-dormant-pr-parking-policy.plan.md](../plans/238-dormant-pr-parking-policy.plan.md)
- **Report**: [238-dormant-pr-parking-policy.report.md](../reports/238-dormant-pr-parking-policy.report.md)
- **Acceptance test**: `src/tests/acceptance/238-dormant-pr-parking-policy.acceptance.test.ts` (10 scenarios)
- **Endpoints**: `POST /api/mr-tracking/park`, `POST /api/mr-tracking/unpark`, `POST /api/mr-tracking/close-dormant`, extended `GET /api/mr-tracking` (`parked[]`, `dormantThresholdDays`) & `PATCH /api/project-config` (`dormantThresholdDays`)
- **Decisions**: `parkedAt: string | null` on `TrackedMr` preserves lossless unpark/auto-unpark; segregated `ReviewRequestCloseGateway` (`gh pr close` without `--delete-branch`, `glab mr close`) reuses egress-scanned `NoteCommentPostGateway`.
