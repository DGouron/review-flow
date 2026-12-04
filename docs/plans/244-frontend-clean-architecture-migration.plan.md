# Frontend Clean Architecture migration — master plan

## Status: implemented

This plan is the shared contract of every lot of the dashboard migration (specs 244 to 254). Each lot has its own spec, plan and report; this file holds the decisions every lot must respect. A lot that needs to break one of them stops and reports to the orchestrator instead of improvising.

## Why

The dashboard (`src/dashboard`) is ~15k lines of untyped browser JS plus a 4,358-line inline `<script type="module">` in `index.html` that owns all state, every fetch→render cycle, the WebSocket, 8 polling intervals and 34 `window.X` globals for inline handlers. It is not type-checked, excluded from coverage, and spec 72 (extract dashboard domain modules) was never actually delivered. The backend follows Clean Architecture; the frontend does not.

## Decisions (validated by the product owner, 2026-12-02)

| Topic | Decision |
|-------|----------|
| Stack | **TypeScript vanilla + Vite**. No UI framework (no React), no MSW. |
| Styles | Keep `styles.css` and `shell.css` as they are. Same DOM ids and classes so the CSS keeps applying. No Tailwind. |
| Method | **Strangler Fig**. Legacy `src/dashboard` keeps running until its replacement lands; legacy is encapsulated, never extended. |
| Behavior | **Zero functional change**. Same endpoints, same WS messages, same texts (en/fr), same DOM structure. A lot that finds a legacy bug signals it in its report; it does not fix it. |
| Backend | No change to HTTP routes, WS messages or server presenters. Only the static serving / build wiring may change (lot 244 and lot 254). |
| Dependencies | `vite` is the only approved new dependency. Anything else must be justified in the PR description and flagged in the report. |
| PR flow | Stacked PRs: each wave branches from the branch of the wave it depends on. |
| Reference | `practivizio-app/platform` and `practivizio-app/editor-tooling` (Clean Architecture frontends) — adapted to vanilla TS and to this repo's naming rules. |
| Test data | **Builders** extending `EntityBuilder` (`src/tests/builders/entityBuilder.ts`), in `src/tests/builders/<subject>.builder.ts` — repo-wide, never a new factory. Lot 256 converts the existing factories. |
| Dev harness | Frontend config: nested `src/frontend/CLAUDE.md` + path-scoped rules `.claude/rules/frontend-coding-standards.md`, `frontend-testing-strategy.md`, `test-data-builders.md`, skill `frontend-architecture`; persona **Robert** (`.claude/skills/robert/`) loaded by the reviewer, planner, implementer, debug, pair-programming and tdd agents (lot 255). |

## Target layout

```
src/frontend/
├── main/                         # Composition roots — one per page, the only place that instantiates
│   ├── setup.main.ts
│   ├── stats.main.ts
│   └── app.main.ts               # index page (served as preview until lot 254)
├── shared/
│   └── foundation/               # Frontend kernel (lot 244): html template + escaping, view mounting, event delegation,
│                                 # http client, realtime (WebSocket) client, scheduler (polling, testable clock),
│                                 # translator port, browser storage port, UseCase / Presenter contracts
└── modules/<boundedContext>/
    ├── <boundedContext>.composition.ts
    ├── entities/                 # Types, value objects, gateway contracts (*.gateway.ts) — no DOM, no fetch
    ├── usecases/                 # One intention = one use case (*.usecase.ts) — no DOM, no fetch
    └── interface-adapters/
        ├── gateways/             # *.http.gateway.ts, *.realtime.gateway.ts, *.storage.gateway.ts
        ├── presenters/           # *.presenter.ts — domain → view model, ALL presentation logic, translations
        ├── viewModels/           # *.viewModel.ts — plain data shapes
        ├── views/                # *.view.ts — Humble Objects: (viewModel) => html, zero logic, zero DOM access
        └── controllers/          # *.controller.ts — binds DOM events (data-action delegation) to use cases, mounts views
```

Rules:

- **Naming**: this repo's rules apply (camelCase files with layer suffix, full words, `@/` alias + `.js` extension, no barrels, no `as Type`, `null` not `undefined` in domain types, `async/await` only).
- **Dependency rule**: entities ← usecases ← interface-adapters ← main. A module never imports another module; shared code goes to `src/frontend/shared/`. `src/frontend` never imports server code (`src/modules`, `src/shared`, `src/main`) — types shared with the server are re-declared or validated with Zod at the gateway boundary.
- **No globals**: no `window.X = …`, no inline `onclick`/`onchange`. Events go through `data-action` attributes and the foundation's delegation helper.
- **State**: a page's state lives in its use cases / a small store owned by the composition root, never in module-level mutable variables of views or controllers.
- **Views** return strings through the foundation's escaping `html` template; DOM writes go through the foundation's patch helper (successor of `domPatch.js`) so focus and in-flight clicks survive polling.

## Testing

- Tests in `src/tests/units/frontend/` mirroring `src/frontend/` (project rule), acceptance tests in `src/tests/acceptance/frontend/`. Full strategy: `.claude/rules/frontend-testing-strategy.md`.
- Vitest, `environment: 'node'` by default. Detroit school.
- **Slice tests**: use case + presenter driven with stub gateways (classes implementing the contract, never `vi.fn()` for gateways), asserting the view model.
- **Views**: pure functions, asserted on the produced HTML.
- **HTTP gateways**: tested with an injected fake `fetch` (no MSW).
- **Controllers**: kept thin; tested through the foundation's DOM seam (lot 244 decides how — a DOM library such as happy-dom is allowed only if lot 244 justifies it).
- Coverage thresholds (80%) apply to `src/frontend/**`.
- Test data: **builders** in `src/tests/builders/<subject>.builder.ts` extending `EntityBuilder` — never factories (`.claude/rules/test-data-builders.md`). Stubs in `src/tests/stubs/frontend/` (project rule).

## Build & serving (lot 244 owns the details)

- Dedicated `src/frontend/tsconfig.json` (DOM lib, bundler resolution); root `tsconfig.json` excludes `src/frontend`; `yarn typecheck` checks both.
- Vite multi-page build of `src/frontend` into `dist/dashboard/`, coexisting with the legacy files copied by `scripts/copyAssets.mjs`. A migrated page replaces its legacy HTML at the same URL; the index page is served as a preview page until lot 254.
- `yarn dev` keeps serving a working dashboard.
- oxlint: browser env and layer `no-restricted-imports` overrides for `src/frontend/**`; an architecture test enforces suffixes, module sealing and the no-globals rule.

## Lots

| Spec | Lot | Scope (legacy files) | Base branch | Wave |
|------|-----|----------------------|-------------|------|
| 244 | Foundation | toolchain, `src/frontend/shared/foundation`, guardrails, test setup, i18n port, empty preview page | `master` | 1 |
| 255 | Frontend dev harness | `.claude/` frontend rules + skill, persona Robert, builders rule, Antigravity/Gemini mirrors — no source code | 244 | 1b |
| 245 | Setup wizard | `setup.html` + `setupWizard*.js` (5 files) | 244 | 2 |
| 246 | Stats page | `stats.html` + `stats*.js`, `quality.js` usage; vendored Lucide instead of unpkg `@latest` | 244 | 2 |
| 247 | App shell | `index.html` shell: header, tabs, view navigation, shell preferences, health pill, capacity badge, version update, notifications, desktop notifications, logs, session metrics, loading, realtime WebSocket, project selection | 244 | 2 |
| 248 | Review queue | `reviewQueue*`, `queueKeyboard`, `priority`, `reviewSla`, `liveReviews`, `dormantCloseModal`, `sizeBlockPanel`, pending reviews | 247 | 3 |
| 249 | PR detail panel & Ember | `prDetailPanel`, `mrSheet`, `prBrief`, `mergeRequestTokenUsage`, `emberContext`, `emberChat`, `emberAvatar*` | 248 | 4 |
| 250 | Team | `teamView`, `teamIntelligence`, `developerSheet`, `insightsReport`, `sharedViewHelpers` | 247 | 3 |
| 251 | Worktrees & monitoring | `worktreePanel`, `worktreeView`, `monitoringPolling`, `monitoringView` | 247 | 3 |
| 252 | Settings, projects & overview | `settingsModal`, `budgetSettings`, `aiProviderCatalog`, `managePanel`, `tokenUsage`, `overview`, `keyInsights`, `collapsibleList` | 247 | 3 |
| 253 | Tribunal 3D | `tribunal*` (6 files) | 247 | 3 |
| 256 | Factories → builders | convert `src/tests/factories/*` to builders in `src/tests/builders/`, update their tests, delete the factories, sweep the remaining factory mentions in `.claude/skills/clean-architecture/examples.md` | 244 | 2 |
| 259 | Wave-3 integration | cross-lot seams left open by 248, 250, 251, 252: queue rows → team counters, `focusReviewQueue` semantics, settings SLA impact and saved SLA / dormant policy, capacity badge after a save, review files after a purge, single `/api/repositories` parser | `master` | 4 |
| 254 | Cutover | preview page becomes `index.html`; delete `src/dashboard` legacy, its tests and dead modules (`queueLanes`, `cardCounters`, `assignee`, `cleanup`, `teamTab`); `allowJs` off; docs | all | 5 |

Cross-lot seams known in advance: `formatBytes` (worktreePanel → monitoring, worktree view), `formatIdleAge` + SLA (queue → PR panel, settings), density preference (shell → queue), `formatTokenCount` (token usage → PR panel), `drawGradeTrendChart` (stats → index). Shared pure helpers move to `src/frontend/shared/` in the lot that first needs them; later lots reuse them.

## Per-lot workflow

1. Branch `refactor/<spec>-frontend-<slug>` from the base branch above.
2. Write `docs/specs/<spec>-frontend-<slug>.md` (`## Status`, `## Context`, `## Rules`, `## Scenarios`) — rules describe the parity behaviors to preserve.
3. Persist `docs/plans/<spec>-frontend-<slug>.plan.md`.
4. Acceptance test first (RED), then TDD inside-out (entities → use cases → presenters → views → gateways → controllers → composition root).
5. The lot owns the migration of its translation keys into its module.
6. `yarn verify` and `yarn build` green; spec `## Status: implemented`; report in `docs/reports/<spec>-frontend-<slug>.report.md` (deviations, legacy bugs found, seams left for other lots).
7. Do **not** edit `docs/feature-tracker.md` (the orchestrator does, to avoid stacked-PR conflicts).
8. Conventional commit, push, PR against the base branch, title `refactor(dashboard): spec-<n> <summary>`.

## Freeze

While the migration runs, new dashboard features should wait or land in the target shape; a fix on legacy code in an area already migrated must be ported to `src/frontend`.
