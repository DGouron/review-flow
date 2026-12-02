# Dashboard settings, project management, economics and overview — plan

## Status: implemented

Spec: `docs/specs/252-frontend-settings-overview.md`. Master plan: `docs/plans/244-frontend-clean-architecture-migration.plan.md`. Plug contract: `docs/plans/247-frontend-app-shell.plan.md`.

## Steps (one commit per module)

1. Spec + plan.
2. Acceptance test `src/tests/acceptance/frontend/252-frontend-settings-overview.acceptance.test.ts` (RED), driven through the real `mountAppShell` and the four module compositions mounted as view slots on a fake page.
3. `overview` module + `overview.slot.main.ts`.
4. `projectManagement` module + `projectManagement.slot.main.ts`.
5. `economics` module + `economics.slot.main.ts` + shared `formatTokenCount`.
6. `settings` module + `settings.slot.main.ts` + the two shell seams (language change, SLA impact preview).
7. Acceptance GREEN, `yarn verify`, `yarn build`, report.

## Layout

```
src/frontend/modules/
├── overview/           /api/overview + realtime init/state → #overview-section, card click → projectSelection.selectProject
├── projectManagement/  #manage-projects-toggle + #manage-panel, /api/repositories POST/DELETE/PATCH → repositories.replace
├── economics/          #economics-sheet, #header-budget-label, token usage, budget tile/slider, budget-status/exceeded
└── settings/           #settings-modal (notice / project dialog, SLA preview, save), global review settings
src/frontend/shared/
├── format/tokenCount.ts             # formatTokenCount (also lot 249)
└── shell/
    ├── repositoriesPayload.ts       # /api/repositories body → Repository[] (projectManagement + settings)
    └── slaImpactPreview.ts          # port: the review queue (lot 248) provides the breach count preview
```

## Decisions

| Topic | Decision | Why |
|-------|----------|-----|
| Forms | Settings dialog and add form stay uncontrolled: the controller reads fields on submit and patches parts in place (`elements(selector)`, `fields(selector)` lookups given by the slot) | re-rendering would drop the reader's edits, focus and an ongoing slider drag |
| Interface language | `ShellPorts.language` typed `LanguagePort` (`ReadableValue<Language>` + `change`), implemented by the existing `LanguageSwitch` | the settings dialog switches the page language (legacy `changeLanguage`); additive one-line type change |
| SLA impact | new port `SlaImpactPreview` in `ShellPorts`: lot 248 `provide`s a breach counter, settings asks it; no provider → no impact line | the count needs the review queue model (lot 248); no import of lot 248 code |
| Repositories payload | shared `parseRepositoriesPayload` used by projectManagement and settings | two modules of this lot need it; the shell module keeps its copy (lot 254 folds) |
| Static texts | legacy English-only or French-only texts go through the translator with the same text in both languages | presenters own every word; zero visible change |
| `keyInsights.js`, `collapsibleList.js` | not ported | dead import in `index.html`; `#recent-reviews` belongs to lot 248 |
