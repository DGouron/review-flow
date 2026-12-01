# Configure a per-project review SLA and highlight breaches in the queue

## Status: implemented

## Context

When a repository accumulates 50 to 100+ open pull requests, showing only the age of the last activity ("3 days ago") does not tell the reviewer which pull requests have exceeded the team's expected review turnaround time or are close to breaching it. Teams also run different turnaround expectations per repository (for example 24 hours on a core web app versus 48 hours on an internal tooling repo) and never want repositories mixed together. This spec adds a configurable per-project review SLA with live visual indicators, breach filtering, and urgency sorting.

## Rules

### Per-project configuration

- each configured project has its own review SLA target in hours (default `24`, allowed range `4` to `120`) and warning threshold percentage (default `75`, allowed range `50` to `90`), editable from the project Settings dialog
- projects remain strictly isolated (1 repository = 1 project); changing a project's SLA never affects other projects and never merges queues across repositories
- saving an out-of-range SLA target is rejected with the French error message: `Le délai SLA doit être compris entre 4 et 120 heures`
- saving an out-of-range warning threshold is rejected with the French error message: `Le seuil d'alerte doit être compris entre 50 % et 90 %`

### SLA calculation and visual state

- for each active pull request (`approve`, `fix`, or `review` lane), elapsed wait time is measured from its last activity timestamp against the active project's SLA target
- a pull request is in state:
  - `ok` when elapsed time is below `warningPercent` of the SLA target
  - `warn` when elapsed time is between `warningPercent` and `100%` of the SLA target (inclusive)
  - `breach` when elapsed time strictly exceeds `100%` of the SLA target, displaying the overrun duration (for example `+6h`)
- dormant pull requests (idle beyond the project's dormant threshold) and parked pull requests are excluded from active SLA breach counts and never inflate the active urgency badge
- every active queue row displays a compact visual SLA indicator (status icon, elapsed or overrun label, and progress bar); the PR detail drawer shows the full SLA progress against the project target

### Filtering, sorting, and project overview

- the queue header displays a one-click `Hors SLA` toggle pill showing the active project's current breach count; toggling it filters the active lane to breached pull requests only
- the queue sort selector includes `SLA (urgence)` as the default sort order, ranking breached pull requests first by longest overrun, followed by warning and ok pull requests by highest SLA ratio
- the project switcher lists each project's active hors-SLA count next to its total count so the reviewer immediately sees which repository needs attention without mixing pull requests
- updating the SLA target or warning threshold in Settings immediately recalculates the visible statuses, progress bars, and breach count

## Scenarios

- default SLA: {project without custom SLA setting, PR idle 10h} → target 24h, state `ok`, 0 hors SLA
- warning threshold: {SLA 24h, warning 75%, PR idle 20h} → state `warn` (83%), not counted as breach
- breach with overrun: {SLA 24h, PR idle 30h in `approve` lane} → state `breach`, displays `+6h`, breach count = 1
- dormant excluded from breach: {SLA 24h, 1 PR idle 30h in `approve`, 10 PRs idle 45 days in `dormant`} → active breach count = 1 (dormant PRs excluded)
- hors-SLA filter toggle: {2 ok PRs + 1 breached PR in `approve`, toggle `Hors SLA` on} → only the 1 breached PR shown
- urgency sort: {PR A idle 40h, PR B idle 12h, PR C idle 28h with SLA 24h} → order PR A, PR C, PR B
- live settings impact: {SLA changed from 48h to 24h on project A, PR idle 30h on project A, PR idle 30h on project B} → project A breach count increases by 1; project B remains unchanged at 48h
- invalid SLA target: {SLA target set to 2h or 200h} → rejected with `Le délai SLA doit être compris entre 4 et 120 heures`
- invalid warning threshold: {warning threshold set to 20% or 95%} → rejected with `Le seuil d'alerte doit être compris entre 50 % et 90 %`

## Out of Scope

- business-hours or weekend-excluded SLA calendars (wall-clock hours only for this iteration)
- automated Slack, email, or platform escalation notifications on SLA breach
- cross-repository aggregated queues or combined SLA dashboards
- "quick wins" or small-diff priority shortcuts (diff size does not reflect risk)

## Glossary

| Term | Definition |
|------|------------|
| SLA target | Maximum expected review wait time in hours configured per project |
| warning threshold | Percentage of the SLA target at which a pull request turns amber before breaching |
| breach (hors SLA) | Active pull request whose wait time since last activity exceeds the project's SLA target |
| overrun | Amount of time elapsed past the project's SLA target |

## Implementation

- **Plan**: [237-configurable-review-sla.plan.md](../plans/237-configurable-review-sla.plan.md)
- **Report**: [237-configurable-review-sla.report.md](../reports/237-configurable-review-sla.report.md)
- **Acceptance test**: `src/tests/acceptance/237-configurable-review-sla.acceptance.test.ts` (9 scenarios)
- **Endpoints**: extended `PATCH /api/project-config` (`reviewSlaHours`, `reviewSlaWarningPercent`), `GET /api/mr-tracking` (`reviewSla`), and `GET /api/repositories` (`slaSummary`)
- **Decisions**: Flat config fields on `ProjectConfig` with exact integer-scaled millisecond boundary checks in `reviewSla.ts` / `reviewSla.js`; dormant & parked rows carry `sla: null` and are strictly excluded from breach counts.
