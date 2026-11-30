# Implementation Report — SPEC-237: Configure a per-project review SLA and highlight breaches in the queue

- **Spec**: [docs/specs/237-configurable-review-sla.md](../specs/237-configurable-review-sla.md)
- **Plan**: [docs/plans/237-configurable-review-sla.plan.md](../plans/237-configurable-review-sla.plan.md)
- **Acceptance Test**: `src/tests/acceptance/237-configurable-review-sla.acceptance.test.ts` (9/9 scenarios GREEN)
- **Date**: 2026-11-30

## Summary

Implemented per-project configurable review SLA targets (`4`–`120` hours, default `24`) and early-warning thresholds (`50`–`90` %, default `75`), real-time SLA evaluation and breach highlighting across active queue lanes (`approve`, `fix`, `review`), strict exclusion of dormant and parked PRs, one-click `Hors SLA` filtering, default `SLA (urgence)` sorting, full progress display in the PR detail drawer, and isolated per-project hors-SLA counts in the project switcher.

## Key Files Created
- `src/modules/tracking/entities/tracking/reviewSla.ts` (+ unit test)
- `src/modules/tracking/usecases/tracking/getProjectSlaSummary.usecase.ts` (+ unit test)
- `src/dashboard/modules/reviewSla.js` (+ 1-to-1 unit test `reviewSla.test.ts`)
- `src/tests/acceptance/237-configurable-review-sla.acceptance.test.ts`

## Key Files Modified
- `src/config/projectConfig.ts` (`reviewSlaHours`, `reviewSlaWarningPercent`, `getProjectReviewSla`)
- `src/modules/cli-configuration/usecases/projectConfig/updateProjectConfig.usecase.ts`
- `src/modules/cli-configuration/interface-adapters/controllers/http/projectConfig.routes.ts`
- `src/modules/cli-configuration/interface-adapters/controllers/http/repositories.routes.ts`
- `src/modules/tracking/interface-adapters/controllers/http/mrTracking.routes.ts`
- `src/main/routes.ts`
- `src/dashboard/modules/{reviewQueue,reviewQueueView,prDetailPanel,settingsModal,tabBar,shellTranslations,i18n}.js`
- `src/dashboard/{index.html,shell.css}`
