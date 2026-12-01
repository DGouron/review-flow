---
title: Dashboard & Command Center
scope: guide
last-updated: 2026-12-01
---

# Dashboard & Command Center

The Reviewflow dashboard (`http://localhost:3847`) is organized around **1 repository = 1 project** with five top-level views, live `FR / EN` language switching, and `a/A` accessibility text scaling (`100% / 115% / 130%`).

## 1. Reviews (High-Density Queue & Triage)

Built to stay legible with 100+ open pull requests on a single repository:

- **Five actor-oriented lanes**: `To approve`, `To fix`, `In review`, `Dormant`, and `Parked`.
- **Single-line toolbar**: instant search (`/`), author `<select>`, `Over SLA` breach filter pill, sort selector (`SLA urgency`, `Oldest first`, `Newest first`), and `Compact` (18 rows/page) / `Comfort` (11 rows/page) density toggle.
- **Keyboard triage**: `j` / `k` move row cursor, `x` toggles row selection, `Enter` opens the PR detail drawer, `/` focuses search, `Escape` closes drawers/popovers.
- **Parking**: parking is local to Reviewflow, can be undone, and wakes the PR up automatically on new activity.
- **Floating bulk bar**: batch `Follow-up`, `Nudge`, `Park`, `Unpark`, or explicit opt-in `Close on GitHub/GitLab` (with confirmation modal and editable polite message; remote branches are never deleted).
- **On-demand right drawer**: closed by default so the queue occupies full width. Clicking a row or `? Explain` opens the structured 5-section **PR Brief** (`What it does`, `Problem solved`, `Risky parts`, `Check by hand`, `Size`) and the **Ember** conversational assistant.

## 2. Courtroom / Tribunal (Live 3D Orchestrated Hearing)

Visualizes orchestrated reviews (`review.mode: "orchestrated"`) for a single target pull request across all 7 `ReviewRole` personas (`greffe`, `lot:bugs`, `lot:architecture`, `lot:lisibilite`, `lot:tests`, `contradiction`, `arbitre`):

- **Three entry points**: top `Tribunal` / `Courtroom` nav tab (with pulsing live indicator), `3D Hearing` / `Audience 3D` button on running rows, or inside the `PR Detail` drawer.
- **Zero-dependency 3D stage**: wide 3-tier amphitheater rendered on 2D Canvas with offline editorial neon SVG character bust medallions framed by counter-rotating 3D wireframe gyroscopic rings, curved 3D `SendMessage` particle arcs, and automatic nameplate collision avoidance.
- **Custom personas**: configure per-project display names (for example `Dave` for `greffe`, `Zaz` for `contradiction`) under `tribunal.personas` in `.claude/reviews/config.json`.
- **Zero-occlusion voice dock & 2-tab side panel**: below-stage `Now speaking` / `À la parole` dock bar with step arrows (`←` / `→`), paired with `Court Transcript` and `Agent Dossier` tabs plus a 4-phase replay stepper (`Play/Pause`, `1×/2×`, `Replay`).
- **Secret-safe transcripts**: defense-in-depth redaction strips tokens, Bearer headers, PEM keys, env secrets and raw tool stdout before any statement reaches the browser.
- **Accessibility**: switch between `3D Stage` and `2D Schematic` anytime; OS `prefers-reduced-motion: reduce` automatically pauses continuous 3D motion.

## 3. Team (Actionable, Blameless Team Intelligence)

Replaces individual `/10` ratings and gamified nicknames with collective, actionable team flow diagnostics:

- **Flow & Bottlenecks** (default tab):
  - **Cycle-time breakdown (30 days)** split into first-review wait, author fix rounds, and final approval wait vs the project SLA (`Bottleneck #1` + over-SLA queue jump; displays an explicit empty state when fewer than 3 completed PRs exist).
  - **Recurring blocking defect patterns (30 days)** with clickable scope filters and tailored one-click preventive actions (confirmation modal for repo checklists/rules/workshops — blocking `..` traversal and `CODEOWNERS` — or direct 600-line `maxDiffLines` budget apply).
  - **Knowledge silos (Bus factor)** flagging scopes with ≥5 reviews and bus factor 1, with one-click co-reviewer pairing (`Pair @reviewer` → `Active co-reviewer`).
  - **7-day review load** chart highlighting overloaded reviewers (`overloaded` when carrying ≥6 reviews and ≥2× team median).
  - **Export action plan**: copies and downloads a shareable Markdown summary (`team-action-plan.md`).
- **Support & Load**: alphabetical contributor cards with active domains, 7-day load, clickable queue counters (`to fix`, `to approve`, `over SLA`, `dormant`), and a factual support tip.

### Project statistics page

The `Project statistics` button in the Team view header opens `/stats?path=<project>`, a dedicated page with a project switcher and a `Recalculate` button that backfills missing diff data:

- **KPI header**: PRs reviewed, bugs caught, lines reviewed and average review time, with how many reviews were graded `A` or `B` and the total review time.
- **Volume**: commits plus lines added and deleted across reviewed pull requests.
- **Charts**: review activity, reviews per month, grade trend (`A` best · `E` worst, filterable per developer) and bugs found by category.
- **Key insights**: the most notable shifts (code volume, review volume, dominant bug category, review time), worded and dated in the reader's language (`FR / EN`).

Bug categories only appear once reviews emit the `categories=` segment of the [`REVIEW_STATS` marker](../reference/markers.md).

## Ember (review assistant)

Ember answers questions about the reviews of the current project. Open it from the `Ember` button in the top bar or the `✦ Ember` tab of the PR drawer:

- **Context card**: shows what Ember is looking at — the selected pull request (subject and scope) or the whole project — the AI engine answering, and suggested questions (`Prod risks?`, `Summarize threads` for a PR; longest-waiting PRs, PRs needing many follow-ups, the team's week for a project).
- **Memory**: recurring findings Ember derives are stored per project through the [`record_insight`](../reference/mcp-tools.md#record-insight) MCP tool and reused in later answers.

## 4. Worktrees & 5. Monitoring

- **Worktrees**: inspects active/idle/stale review worktrees on disk, triggers manual sweeps, and purges expired review reports.
- **Monitoring**: live server status, configured AI Engine (`<Provider> / <Model>`), Reviewflow process RSS/heap/CPU, host load, and active AI sessions refreshed every 5 seconds.
