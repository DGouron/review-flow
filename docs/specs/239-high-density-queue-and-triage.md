# Scale the review queue to 100+ pull requests per project with compact triage and on-demand drawer

## Status: implemented

## Context

The current dashboard renders multi-line cards alongside a permanently open right-hand side panel. With 10 to 15 pull requests that layout works, but with 100+ open pull requests in a single repository it wastes horizontal space, forces heavy scrolling, and slows repetitive triage. This spec evolves the single-project queue into a high-density triage table with an on-demand PR/Ember drawer, search, pagination, bulk actions, and keyboard navigation while preserving every existing ReviewFlow capability.

## Rules

### Per-project isolation and high-density table

- the queue always displays a single selected repository at a time (1 repository = 1 project); switching projects resets pagination, selection, and author filter
- the queue renders pull requests in a 5-column table: selection checkbox, grade badge (`A` to `E` only, never a `/10` score), pull request identity (number, title, author, explicit status reason, optional scope), threads and SLA indicator, and row actions
- default density is `Compact` (single-line rows, 18 to 25 rows per page); the user can toggle `Confort` density (roomier spacing, fewer rows per page)
- each row retains its primary actor gesture (`Approuver`, `Relancer`, `Annuler`, or `Parquer`), an explicit `? Expliquer` button to open the PR brief, and a direct external link to the pull request on GitHub or GitLab
- lane tabs preserve actor hints (`par toi`, `par l'auteur`, `par l'IA`, `+ de 30 j`, `hors file`) and display a one-line context subtitle explaining what the active lane represents
- UI wording stays AI-provider agnostic (never hardcoding a single vendor name in labels, workers, budgets, or status bars) so multiple model providers can be plugged in seamlessly

### On-demand side drawer and layout stability

- the right-hand PR detail and Ember drawer is closed by default, giving the queue table full viewport width; clicking a row or `? Expliquer` opens the `Détail PR` tab on demand, while the header `Ember` button opens the `Ember` tab
- clicking `? Expliquer` preserves the full structured AI brief flow inside the `Détail PR` tab (busy state on the row button, loading skeleton, five-section structured brief: what it does, problem solved, risky parts, what to check by hand, size and areas, plus `Creuser avec Ember`, `Copier`, and `Régénérer`)
- switching between the 4 main views (`Reviews`, `Équipe` / `Team`, `Worktrees`, `Monitoring`) resets vertical scroll to the top — the queue tab avoids the ambiguous French label `File`
- row exit animations and hover highlights never cause a horizontal scrollbar to appear on the table container or page viewport
- background polling updates only changed sections without wiping focus, text inputs, or in-progress clicks

### Search, pagination, bulk actions, and keyboard triage

- a single toolbar line provides instant search (matching PR number, title, or scope), author filter, sort selector, density toggle, and manual thread sync
- pagination controls display the current slice and total count (for example `1–18 / 96 PR`) with previous/next navigation
- selecting one or more rows reveals a floating bottom bulk-action bar with count, bulk actions relevant to the current lane (follow-up, nudge, park), and clear selection
- keyboard shortcuts operate whenever focus is not inside a text input: `j` / `k` move the row cursor, `x` toggles selection on the focused row, `Enter` opens the PR drawer for the focused row, `/` focuses the search input, and `Escape` closes open drawers, popovers, or modals

### Preserved ReviewFlow shell capabilities

- the header retains the project switcher, 4 views (`Reviews`, `Équipe`/`Team`, `Worktrees`, `Monitoring`), System Health & self-update pill, live AI Workers capacity popover, Budget sheet trigger, Server Logs trigger, Settings modal trigger, Ember trigger, an `FR / EN` language toggle (persisted locally, translating the entire dashboard live), and an `a/A` accessibility text-size toggle (`Normal`, `Grand`, `Très grand`, persisted locally)
- a persistent compact status footer displays live WebSocket connection status, active repository path, platform, configured AI provider and model, active review skills, and session triage metrics

## Scenarios

- full-width default layout: {user opens dashboard on project with 120 PRs} → side drawer closed, queue table uses full width, 18 rows shown on page 1 with `1–18 / ...` pagination
- search narrowing: {120 PRs in project, user types `auth` in search} → only PRs whose number, title, or scope matches `auth` remain, pagination resets to page 1
- density toggle: {queue in `Compact` mode, user clicks density toggle} → switches to `Confort` mode with increased row padding and adjusted page size
- on-demand drawer: {drawer closed, user clicks `? Expliquer` on PR #4912} → drawer opens on `Détail PR` tab, row button shows busy state, and the 5-section structured AI brief loads with `Creuser avec Ember`, `Copier`, and `Régénérer`
- bulk selection bar: {user checks 3 rows} → floating bottom bar appears showing `3 sélectionnées` with lane-appropriate bulk actions and `Annuler`
- keyboard triage: {queue focused, user presses `j`, `x`, `Enter`, `Escape`} → cursor advances, row is checked, PR drawer opens, drawer closes
- search shortcut safety: {user is typing `j` inside search input} → letter `j` is typed in input, row cursor does not move
- no horizontal overflow on action: {user approves a PR row} → row animates out cleanly with zero horizontal scrollbar on table or viewport
- project switch isolation: {user selects 2 rows on project A, switches to project B} → selection cleared, page reset to 1, only project B pull requests shown

## Out of Scope

- unified cross-repository inbox mixing pull requests from multiple projects
- "quick wins" or small-diff filter presets
- inline source code diff viewing or code commenting inside ReviewFlow
- approving pull requests via platform API without opening the platform review page

## Glossary

| Term | Definition |
|------|------------|
| on-demand drawer | Collapsible right-hand panel for PR details, Ember chat, budget, logs, or developer profile |
| density mode | Row spacing preference (`Compact` vs `Confort`) controlling visible rows per page |
| row cursor | Currently highlighted queue row targeted by keyboard shortcuts (`j`, `k`, `x`, `Enter`) |

## Implementation

- **Plan**: [239-high-density-queue-and-triage.plan.md](../plans/239-high-density-queue-and-triage.plan.md)
- **Report**: [239-high-density-queue-and-triage.report.md](../reports/239-high-density-queue-and-triage.report.md)
- **Acceptance test**: `src/tests/acceptance/239-high-density-queue-and-triage.acceptance.test.ts`
- **Modules**: `shellPreferences.js`, `queueKeyboard.js`, extended `reviewQueue.js`, `reviewQueueView.js` (5-column table, toolbar, pagination, floating bulk bar), `headerCapacityBadge.js` (AI Workers popover), `shellTranslations.js` (`Reviews` tab, provider-agnostic copy), `index.html`, `shell.css`.
