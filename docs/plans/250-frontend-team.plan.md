# Team view — plan

## Status: implemented

Spec: `docs/specs/250-frontend-team.md`. Master plan: `docs/plans/244-frontend-clean-architecture-migration.plan.md`. Shell contract: `docs/plans/247-frontend-app-shell.plan.md`.

## Steps

1. Shared shell seam (additive): `shared/shell/reviewQueueRows.ts` (`ReviewQueueRowSummary`, `ReviewQueueRowsPort`, `ReviewQueueRowsChannel`), `reviewQueueRows` in `ShellPorts` and in `mountAppShell`; `search` added to `FocusReviewQueueRequest` (legacy `jump-scope` filled the queue search).
2. Acceptance test `src/tests/acceptance/frontend/250-frontend-team.acceptance.test.ts` (RED) on the real `composeTeamIntelligence()` with a fake HTTP server, realtime client, manual scheduler and fake ports.
3. Module `teamIntelligence`, inside-out:
   - entities: `teamIntelligence.ts` (read model + `findDefectPattern`), `teamBoard.ts` (members' waiting work from the queue rows, support tip, dormant / SLA breach counts, flagged member, effective bus factor), `projectName.ts`, `teamIntelligence.gateway.ts` (contracts)
   - use cases: `loadTeamIntelligence`, `reloadProjectStats`, `buildTeamBoard`, `toggleCoReviewer`, `applyPreventiveAction`
   - gateways: `teamIntelligence.http.gateway.ts` (lenient parsing, server label keys stripped of `teamIntel.`), `teamActions.http.gateway.ts`, `projectStats.http.gateway.ts`, `backfillEvents.realtime.gateway.ts`
   - presenters: `teamHeader`, `teamContent` (placeholders + board, composing `teamFlow` and `teamSupport`), `preventiveActionModal`, `teamActionPlan` (Markdown), `teamNotice` (toasts)
   - views: `teamContent.view.ts`, `preventiveActionModal.view.ts`
   - controller: `teamView.controller.ts` (header, content, dialog, polling, realtime, intents, badge)
4. Slot `main/slots/team.slot.main.ts` (finds the legacy ids, browser navigation and file download), translations `teamIntelligence.translations.ts` (legacy `teamIntel.*`, `team.noData`, `team.loading`, `section.stats`, `brief.copied`, `queue.lane.dormant` texts).
5. Acceptance GREEN, `yarn verify`, `yarn build`, report.

## Decisions

| Topic | Decision | Why |
|-------|----------|-----|
| Developer sheet, AI insights, printable report | not ported | unreachable since SPEC-240 (no trigger rendered, no `developers` in the payload); porting dead code is not parity |
| `/api/stats` fetch | kept, answer ignored | legacy `fetchProjectStats` still runs (loading source `stats`, same endpoints); its data only fed the dead developer sheet |
| Queue rows | new shell port `reviewQueueRows` | the counters need the queue lanes and SLA states owned by lot 248; recomputing them would duplicate the queue rules |
| Intent search | `search` added to `FocusReviewQueueRequest` | legacy `jump-scope` set the queue search; the 247 request had no field for it |
| Page state | instance fields of the controller (intelligence, tab, rows, loaded path) | same as the stats and logs controllers; no module-level state |
| Translation keys | prefix `teamIntelligence.`; server label keys (`teamIntel.pattern.*`, `teamIntel.action.*`) mapped by the gateway | module-prefixed dictionaries, the server keeps its keys |
