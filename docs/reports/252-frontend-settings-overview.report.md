# Dashboard settings, project management, economics and overview — report

Spec: `docs/specs/252-frontend-settings-overview.md` (implemented). Plan: `docs/plans/252-frontend-settings-overview.plan.md`. Plug contract: `docs/plans/247-frontend-app-shell.plan.md`.

## Delivered

- **Four modules** under `src/frontend/modules/`, plugged in their shell slots (`src/frontend/main/slots/*.slot.main.ts`):
  - `overview` — `#overview-section` content (`/api/overview`, realtime `init` / `state`, card → `projectSelection.selectProject`).
  - `projectManagement` — `#manage-projects-toggle` + `#manage-panel` (`/api/repositories` POST / DELETE / PATCH → `repositories.replace`).
  - `economics` — `#economics-sheet`, `#header-budget-label`, token usage, budget tile and slider, realtime `budget-status` / `budget-exceeded`.
  - `settings` — `#settings-modal` (notice or project dialog, SLA preview, save → `projectSelection.applySavedConfig` + `repositories.replace`), global review settings, interface language.
- `app.html`: untouched (the shell already carried `data-action="open-economics"` / `close-economics-sheet`).
- Acceptance test `src/tests/acceptance/frontend/252-frontend-settings-overview.acceptance.test.ts`: 29 scenarios through the real `mountAppShell` with the four compositions mounted on a fake page (`src/tests/helpers/frontend/settingsOverviewPage.ts`).

## Verification

- `yarn verify`: typecheck (3 programs) + lint (0 errors) + format + **784 test files / 6275 tests passed**.
- `yarn build`: green (`dist/dashboard/app.html`, `assets/app-<hash>.js` 147 kB, 39 kB gzip).
- Coverage of the four modules and the new shared files (frontend tests): 98.1 % statements, 91.5 % branches, 99.1 % functions, 99.5 % lines.
- Not verified in a real browser session (no browser available to the lot), like lots 244 and 247.

## Parity checklist

| Legacy behavior | Where now |
|-----------------|-----------|
| `renderOverviewHtml`, `renderSparklineSvg`, French empty defaults, sanitized MR / docs links, card click, docs link click not opening the card, refresh on overview / `init` / `state` / language, stale answer ignored | `overview` |
| `buildManagePanelModel`, `renderManagePanelHtml`, toggle (`aria-expanded`, `data-open`), `validateLocalPathInput` messages, add (`is-busy`, `is-error` flash 320 ms, trimmed path), remove (`is-leaving`, 250 ms, overview when the open project goes), enable / disable, `Erreur inconnue` / `Erreur réseau`, `Escape` clears | `projectManagement` |
| `openEconomicsSheet` / `closeEconomicsSheet` (overlay, body scroll, `Escape`), `renderTokenUsageTile` (`formatTokenCount`, month start in UTC), token usage on project load, `renderBudgetTile`, header `$12/$200`, `budget-status`, `budget-exceeded` toast, slider `$<limit>`, `Saved` / `Failed` / `Network error`, `Cap:` / `Apply` labels | `economics` |
| `openSettingsModal` (notice on the overview, refusal notice, `toast.error` toast), `buildSettingsViewModel` defaults, SLA tab (presets, sliders, `75% (18h)`, dormant threshold, impact), project tab and advanced settings, provider → models, model → legacy default model, tabs, dismissals, form validations in order, PATCH body, save flow, global model / trigger / timeout (reload on refusal), interface language | `settings` |

## Shared pieces added to `src/frontend/shared/`

| Path | Purpose |
|------|---------|
| `shared/format/tokenCount.ts` | `formatTokenCount` (`950`, `12.3k`, `1.5m`) — also for lot 249 |
| `shared/shell/repositoriesPayload.ts` | `/api/repositories` answer → `Repository[]` (project management and settings) |
| `shared/shell/slaImpactPreview.ts` | `SlaImpactPreview` port: the review queue provides the SLA breach preview, the settings dialog reads it |
| `shared/shell/elementLookup.ts` | `ElementLookup`, `FieldLookup`, `ValueField`: in-place updates of a rendered form (edits, focus and slider drag survive) |
| `shared/browser/elementLookups.ts` | browser `elementsWithin(container)` / `fieldsWithin(container)` |

**Shared files edited (additive):** `shared/shell/languageSwitch.ts` (new `LanguagePort` interface, implemented by `LanguageSwitch`), `shared/shell/viewSlot.ts` (`language: LanguagePort`, new `slaImpactPreview` port), `main/appShell.main.ts` (one line: `slaImpactPreview: new SlaImpactPreview()`). No foundation file edited.

Test kit: `stubs/frontend/fakeRegionLookups.stub.ts` (`FakeRegionLookups`, `FakeFormField`, `eventInsideAction`, `fieldEvent`), stubs for each module's gateways, builders for the overview, budget, token usage payloads and entities.

## Deviations

| Topic | Deviation | Why |
|-------|-----------|-----|
| Immediate SLA impact | read through the new `slaImpactPreview` port; until lot 248 provides a counter the impact line is not shown (legacy showed it on a project) | the count needs the review queue model (lot 248); no dependency on lot 248 code |
| Interface language | `ShellPorts.language` is now a `LanguagePort` with `change` | the settings dialog switches the page language (legacy `changeLanguage`) |
| Markup | `data-action` added: overview card `open-project-card`, docs anchor `open-project-docs`; settings tabs `switch-settings-tab`, presets `choose-sla-preset`, sliders and dormant select `preview-sla`, provider `choose-provider`, model `choose-model`, project form `save-settings`, `#model-select` `change-review-model`, `#trigger-mode-select` `change-trigger-mode`, `#review-timeout-input` `change-review-timeout`, `#settings-modal-ui-language` `change-interface-language` (replaces its inline `onchange`); manage row buttons carry `data-local-path` / `data-enabled`; the interface language option is marked `selected` (legacy set `.value` after rendering) | `data-action` delegation, no inline handlers; ids and classes unchanged |
| Animations | not ported: anime.js height / stagger on the manage panel toggle (the CSS transition on `data-open` stays), `is-entering` / `is-leaving` on the shell's project tabs, `springIn` on the settings dialog | anime.js has no frontend adapter; the tabs belong to the shell; `springIn` was dead (`animationsjs-open` is never dispatched) |
| Economics | tiles and labels re-render on a language change; the slider listeners are bound once | the shell contract renders again on language change; legacy bound them again on each opening (bug below) |
| Settings dialog | `showModal` skipped when the dialog is already open | legacy threw `InvalidStateError` |
| Removing a repository | the new list (and the setup link) is published 250 ms later when the row is rendered | legacy updated the setup link at once, the tabs and panel 250 ms later |
| `keyInsights.js`, `collapsibleList.js` | not ported | `renderKeyInsightsHtml` is imported by `index.html` but never called (lot 246 owns key insights); `renderCollapsibleList` only serves `#recent-reviews` (lot 248) |

## Legacy bugs noticed (kept, not fixed)

- `initBudgetSlider` adds the `input` / `click` listeners at start and on every opening: after N openings, `Apply` posts `/api/budget` N + 1 times (not reproduced: delegation binds once).
- `t('toast.error')` has no text anywhere: an unreachable config read toasts the raw key `toast.error` (kept).
- The add success flash (`is-success`) targets the input that the next line re-renders away: it is never visible (not ported, same visible result).
- The token usage tile keeps the previous project's figures once the overview is selected (kept).
- A realtime `budget-status` updates the tile but not the header budget label (kept).
- The open settings dialog is not re-rendered when its interface language select switches the language (kept).
- An `<a>` (docs link) inside the overview card `<button>` is invalid HTML (kept).
- Validation and server fallback messages are French whatever the language; the token usage tile, the budget tile and the manage panel speak English whatever the language (kept, same texts in both dictionaries).
- After a settings save, legacy refreshed the header capacity badge (max concurrency may change); the shell `capacity` module only refreshes on the overview, realtime state and language change: **shell gap** for a lot-247 follow-up (the badge total stays stale until then).

## Duplication with the server (reported, not changed)

- `settings/entities/settingsForm.ts` mirrors server validations (external link regex, SLA 4–120 h and 50–90 %, max concurrency 1–10, dormant 14/30/45/60, grades A–E, positive diff budget) and `projectSettings.ts` / `slaPolicy.ts` mirror server defaults (24 h, 75 %, 30 days, 2 reviews) — as legacy did.
- `shared/shell/repositoriesPayload.ts` duplicates the parsing in `modules/projectSelection/interface-adapters/gateways/repositories.http.gateway.ts` (lot 254 can fold them).
- Overview, token usage and budget: no duplication (server presenters shape the data; the client only words it and draws the sparkline).

## What later lots must know

- **248**: call `ports.slaImpactPreview.provide((draft) => count)` with the loaded queue (legacy `previewSlaBreachCount`: `buildReviewQueueModel(...).totalSlaBreachCount` with `reviewSla = { targetHours, warningPercent }` and `dormantThresholdDays` from the draft; `null` without a project) and call the returned function on unmount. `collapsibleList.js` (`#recent-reviews`) is yours.
- **249**: `formatTokenCount` is in `src/frontend/shared/format/tokenCount.ts`; the economics keys are prefixed `economics.` — port the MR token usage keys (`tokenUsage.mergeRequest.*`, `tokenUsage.column.*`, job types) under your own prefix.
- **253**: any `data-action="open-settings"` in the page opens the settings dialog (document delegation).
- **254**: delete `settingsModal.js`, `budgetSettings.js`, `managePanel.js`, `tokenUsage.js`, `overview.js`, `keyInsights.js` and their tests (`collapsibleList.js` once 248 lands); fold `repositoriesPayload.ts` with the shell copy.
- `ElementLookup` / `FieldLookup` (`shared/shell/elementLookup.ts`) are the seam for forms that must be updated in place rather than re-rendered.
