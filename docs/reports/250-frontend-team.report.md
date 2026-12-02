# Team view — report

Spec: `docs/specs/250-frontend-team.md` (implemented). Plan: `docs/plans/250-frontend-team.plan.md`.

## Delivered

- Slot `src/frontend/main/slots/team.slot.main.ts`: finds the legacy ids (`#team-section`, `#i18n-section-team`, `#i18n-team-subtitle`, `#i18n-open-stats`, `#open-stats-sheet-btn`, `#team-tab-content`, `#pattern-action-modal`), provides the page navigation and the file download, mounts the module. `app.html` unchanged (its `data-action="open-stats"` was already in place).
- Module `src/frontend/modules/teamIntelligence/`: entities (team intelligence read model, team board crossed with the queue rows, view state, project name, gateway contracts), 5 use cases, 4 gateways (`teamIntelligence.http`, `teamActions.http`, `projectStats.http`, `backfillEvents.realtime`), 7 presenters (content, flow, support, header, preventive action modal, Markdown action plan, notices), 2 views, 2 controllers (team view, preventive actions), composition, translations (legacy `teamIntel.*`, `team.noData`, `team.loading`, `section.stats`, `brief.copied`, `queue.lane.dormant` texts, generated from the legacy dictionaries).
- Legacy kept: every module listed for the lot and the inline script, still used by `index.html` (lot 254 deletes them).

## Parity checklist

| Behavior | How it was checked |
|----------|--------------------|
| Board markup, action plan Markdown, preventive action modal | Temporary test: legacy `renderTeamViewHtml` / `buildTeamActionPlanMarkdown` / `renderPreventiveActionModalHtml` vs the new gateway + presenters + views on 5 payloads (default, rich, applied, empty, hostile strings) × en/fr × both tabs × with/without queue rows → 40/40 identical (markup compared after collapsing whitespace, Markdown byte-identical). Removed before commit (it imports the legacy JS). |
| Header, loading / failure / overview states, 30 s poll, `backfill-complete`, queue-row re-render, jumps, pairings, budget and snippet actions, copy, export, stats navigation | Acceptance test `250-frontend-team.acceptance.test.ts` (20 scenarios, one `describe` per Rule) + controller tests (25 edge cases: language switch, failure after success, settings save, failed selection, unmount, refusals, unreachable server, clipboard failure) |
| Legacy unit tests `teamView.test.ts`, `teamIntelligence.test.ts` | Ported in spirit to `teamBoard.test.ts` (slice), `teamContent.view.test.ts`, `teamChrome.test.ts` |

Coverage of `modules/teamIntelligence/**`: 98.5% statements, 94.7% branches.

## Decisions and deviations

- **Developer sheet, AI insights generation, printable insights report, team analysis toggle, `backfill-progress` badge: not ported.** They are unreachable since SPEC-240: nothing renders `data-action="open-developer"`, `regenerate-analysis` or `export-report` (the legacy tests assert their absence), `/api/team-intelligence` carries no `developers` / `aiInsights`, and `#backfill-progress` / `#team-analysis-body` do not exist on the index page. `#dev-sheet` stays in `app.html`, inert (its `close-dev-sheet` overlay is never clickable since the sheet never opens). The grade trend chart and quality grades of lots 246 were therefore not needed.
- **`/api/stats?path=…` is still fetched** (with the `stats` loading source) on project open, every 30 s and on `backfill-complete`, its answer ignored: legacy `fetchProjectStats` only fed the dead developer sheet, but it hits the endpoint and drives the loading indicator.
- The stats and team requests start together like legacy (not awaited one after the other).
- A non-JSON or malformed answer of `/api/team-intelligence` shows the failure state, like legacy (its render threw inside the same `try`). A JSON error object (400 / 500) is read leniently like legacy and renders the empty board.
- Placeholders (`Loading team insights...`, the failure and overview states) are re-rendered in the new language on a language switch; legacy left them in the old language until the next fetch.
- The team title follows the project selection as soon as it changes (legacy waited for the next team render, a fraction of a second later).
- The snippet copy toast needs a successful clipboard write: the shell clipboard port rejects when `navigator.clipboard` is missing, where legacy toasted `Brief copied…` anyway. The export still downloads when the clipboard fails, like legacy.
- `console.error` diagnostics are not kept; the visible behavior on failure is the same.
- Server label keys (`teamIntel.pattern.*`, `teamIntel.action.*`) are stripped of their namespace by the gateway and translated under `teamIntelligence.*`.

## Shared pieces added or edited (cross-lot seam — additive)

- **New** `src/frontend/shared/shell/reviewQueueRows.ts` — `ReviewQueueRowSummary` (`lane`, `authorUsername`, `slaState`), `ReviewQueueRowsPort` (`current` / `subscribe` / `publish`), `ReviewQueueRowsChannel`. The team counters (waiting work per author, dormant count, SLA breaches) need the queue rows of lot 248 (legacy `lastQueueModel.allRows`); recomputing them here would have duplicated the queue lanes and SLA rules.
- **Edited** `src/frontend/shared/shell/viewSlot.ts` — `readonly reviewQueueRows: ReviewQueueRowsPort` in `ShellPorts`; `readonly search: string | null` in `FocusReviewQueueRequest` (legacy `jump-scope` filled the queue search; the 247 request had no field for it). Required on purpose: a sibling lot building a request without it fails to compile instead of silently dropping the search.
- **Edited** `src/frontend/main/appShell.main.ts` — `reviewQueueRows: new ReviewQueueRowsChannel()` in the ports (+1 import).
- Test kit: builders `teamIntelligencePayload`, `teamIntelligence`, `reviewQueueRowSummary`; stubs `teamIntelligence.stub.ts` (fake dialog, navigation, badges, project selection, browser, stub gateways); helper `teamViewHarness.ts`.

## What lot 248 must do (until then the counters are 0 and the jumps do nothing)

- Publish every queue row after each rebuild: `ports.reviewQueueRows.publish(allRows.map((row) => ({ lane: row.lane, authorUsername: row.author?.username ?? null, slaState: row.sla?.state ?? null })))`, and `[]` on the overview.
- Apply `focusReviewQueue` with the legacy semantics, `null` / `false` meaning "leave as is", then `navigation.show('queue')`:
  - `{ author, lane }` both set (legacy `showMemberQueue`, from `filter-member`): author filter + lane, selected MR cleared, panel tab `ember` (page not reset);
  - `{ author, slaBreachOnly: true }` (`filter-member-sla`): author filter + SLA-breach-only, page 1;
  - `{ slaBreachOnly: true }` (`jump-sla-breach`): SLA-breach-only, page 1;
  - `{ lane: 'dormant' }` (`jump-dormant-lane`): lane, page 1;
  - `{ search }` (`jump-scope`): queue search text, page 1.

## Legacy bugs noticed (kept, not fixed)

1. The snippet copy toast reuses `brief.copied` ("Brief copied to the clipboard"), and was shown even when no clipboard API exists.
2. The action plan writes the raw bus factor while the card shows bus factor + 1 when a pairing is active.
3. The action plan's `- Project:` line is hard-coded English.
4. A team intelligence answer arriving after switching to the overview is still applied (no stale-request guard), so the overview can show the previous project's board until the next render.
5. `teamIntel.patterns.occurrences` is defined but unused; the developer sheet, insights report and their translations are dead code since SPEC-240 (lot 254 can delete `developerSheet.js`, `insightsReport.js`, `sharedViewHelpers.js`, `#dev-sheet` and their tests).
6. The team intelligence is polled every 30 s even when another view is shown.

## Verification

- `yarn verify`: typecheck (server + frontend + frontend tests), oxlint (no error; size warnings on the controller file, the view file, the translations, the slot `mount` and the composition), oxfmt, 770 files / 6199 tests green.
- `yarn build`: green (Vite `app` bundle 127.7 kB).
