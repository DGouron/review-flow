---
title: Dashboard & Command Center
scope: guide
last-updated: 2026-12-01
---

# Dashboard

`http://localhost:3847` · one repository per project · five views · `FR / EN` · text size `100% / 115% / 130%`.

## Reviews

<LoopVideo name="queue" label="Review queue: keyboard triage, search, then the PR brief and Ember in the drawer" />

| Key | Action |
|-----|--------|
| `j` / `k` | Move the row cursor |
| `x` | Select the row |
| `Enter` | Open the PR drawer |
| `/` | Search |
| `Escape` | Close drawers and popovers |

- **Lanes**: `To approve`, `To fix`, `In review`, `Dormant`, `Parked`.
- **Toolbar**: search, author, `Over SLA`, sort (`SLA urgency`, `Oldest first`, `Newest first`), density `Compact` (18 rows) or `Comfort` (11 rows).
- **Bulk bar**: `Follow-up`, `Nudge`, `Park`, `Unpark`, `Close on GitHub/GitLab` (confirmation, editable message, branches kept).
- **Parking**: local to Reviewflow, undoable, wakes up on new activity.
- **Drawer**: the PR brief (`What it does`, `Problem solved`, `Risky parts`, `Check by hand`, `Size`) and [Ember](#ember).

## Courtroom

<LoopVideo name="tribunal" label="Courtroom replay of an orchestrated hearing: lots audit, cross-examination, then the arbiter's verdict" />

Replays reviews run with `review.mode: "orchestrated"`: seven roles, `greffe` (clerk), `lot:bugs`, `lot:architecture`, `lot:lisibilite`, `lot:tests`, `contradiction` and `arbitre`.

- **Open** from the `Courtroom` tab, the `3D Hearing` button of a running row, or the PR drawer.
- **Replay** four phases with `Play/Pause`, `1×/2×` and `Replay`; read the `Court Transcript` or an `Agent Dossier`.
- **Rename** personas under `tribunal.personas` in `.claude/reviews/config.json`.
- **Redacted**: tokens, Bearer headers, PEM keys, env secrets and raw tool output never reach the browser.
- **Accessible**: `2D Schematic` toggle; `prefers-reduced-motion` pauses the 3D motion.

## Team

<LoopVideo name="team" label="Team view: cycle-time split, recurring defect patterns, then one card per contributor" />

Collective diagnostics, no individual scorecards.

- **Flow & Bottlenecks**: 30-day cycle time split against the SLA, recurring blocking patterns with one-click preventive actions, knowledge silos (bus factor 1, 5+ reviews) with co-reviewer pairing, 7-day load (`overloaded` from 6 reviews and twice the median), `Export action plan` as Markdown.
- **Support & Load**: one card per contributor with active domains, 7-day load, queue counters and a support tip.

## Stats

<LoopVideo name="stats" label="Project statistics: KPIs, weekly activity, grade distribution and grade trend per developer" />

`Project statistics` in the Team header opens `/stats?path=<project>`.

- **KPIs**: PRs reviewed, lines reviewed, reviews ready, bugs caught, average time.
- **Charts**: weekly activity, grade distribution, grade trend per developer, bugs by category, reviews per month, volume.
- **Key insights** in `FR / EN`. `Recalculate` backfills missing diff data.
- Bug categories need the `categories=` segment of the [`REVIEW_STATS` marker](../reference/markers.md).

## Ember

Review assistant, from the `Ember` button or the `✦ Ember` tab of the PR drawer.

- **Context card**: the selected PR or the whole project, the AI engine answering, suggested questions.
- **Memory**: recurring findings saved per project through [`record_insight`](../reference/mcp-tools.md#record-insight).

## Worktrees · Monitoring

- **Worktrees**: active, idle and stale review worktrees; manual sweep; purge of expired reports.
- **Monitoring**: server status, AI engine, process RSS/heap/CPU, host load and active AI sessions, every 5 seconds.
