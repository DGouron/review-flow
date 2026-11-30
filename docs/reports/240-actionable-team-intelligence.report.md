# Implementation Report — SPEC-240: Actionable, blameless team intelligence

- **Spec**: [docs/specs/240-actionable-team-intelligence.md](../specs/240-actionable-team-intelligence.md)
- **Plan**: [docs/plans/240-actionable-team-intelligence.plan.md](../plans/240-actionable-team-intelligence.plan.md)
- **Acceptance Test**: `src/tests/acceptance/240-actionable-team-intelligence.acceptance.test.ts`
- **Date**: 2026-11-30

## Summary

Replaced individual `/10` developer scorecards and gamified nicknames in the `Équipe` view with collective, blameless, actionable team intelligence strictly scoped to 1 repository = 1 project:

- **Domain Layer (`src/modules/statistics-insights/entities/teamIntelligence/`)**:
  - `teamIntelligence.ts`, `cycleTimeBreakdown.ts`, `defectPatterns.ts`, `knowledgeSilos.ts`, `teamIntelligenceState.{ts,schema.ts,guard.ts,gateway.ts}`, `preventiveActionFile.gateway.ts`.
- **Application & Interface Adapters**:
  - `GetTeamIntelligenceUseCase`, `ToggleCoReviewerPairingUseCase`, `ApplyPreventiveActionUseCase`.
  - `FileSystemTeamIntelligenceStateGateway` (`.claude/reviews/team-intelligence.json`) and `FileSystemPreventiveActionFileGateway` (confined writes blocking `..`, absolute paths, and `CODEOWNERS`, with zero auto-commits).
  - `teamIntelligence.routes.ts` (`GET /api/team-intelligence`, `PUT /api/team-intelligence/pairings`, `POST /api/team-intelligence/actions/apply`), wired in `src/main/routes.ts`.
- **Dashboard (`src/dashboard/`)**:
  - New `modules/teamIntelligence.js` (with 1-to-1 unit test) for blameless `buildTeamViewModel()`, `buildTeamActionPlanMarkdown()`, and `renderPreventiveActionModalHtml()`.
  - Refactored `modules/teamView.js` and `modules/teamTab.js` into a 2-tab WAI-ARIA layout (`Flux & Blocages` default + `Entraide & Charge`) with zero `/10` ratings, zero nicknames, and direct queue jumps (`jump-sla-breach`, `jump-dormant-lane`, `jump-scope`, `filter-member`, `filter-member-sla`).
  - Wired confirmation modal, co-reviewer pairing toggle, 600-line budget quick-apply, and Markdown action plan export in `index.html` + `shell.css` + EN/FR `shellTranslations.js`.


## Verification

- `yarn format && yarn verify`: PASS (`tsc --noEmit`, `oxlint`, `oxfmt --check`, `vitest`: 631/631 test files, 5,446/5,446 tests).
