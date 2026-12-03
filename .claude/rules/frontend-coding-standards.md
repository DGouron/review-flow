---
paths:
  - "src/frontend/**"
  - "src/tests/units/frontend/**"
  - "src/tests/acceptance/frontend/**"
  - "src/tests/stubs/frontend/**"
---

# Frontend Coding Standards — `src/frontend/`

Loaded when working on the TypeScript dashboard in `src/frontend/` and its tests. It refines `coding-standards.md` for the browser; it never relaxes it. On conflict, `coding-standards.md` and `CLAUDE.md` win — except for test data, where `test-data-builders.md` wins.

Companions: `frontend-testing-strategy.md` (how it is tested), `test-data-builders.md` (test data), the `frontend-architecture` skill (tactical guide), `docs/plans/244-frontend-clean-architecture-migration.plan.md` (migration contract: decisions, lots, per-lot workflow). The exact foundation API lives in `src/frontend/shared/foundation/` — read it, never guess it.

## Stack and parity

- **TypeScript vanilla + Vite.** No UI framework, no React, no MSW. `vite` is the only approved new dependency; anything else is justified in the PR and flagged in the report.
- **Zero functional change** while migrating: same endpoints, same WebSocket messages, same texts (en/fr), same DOM ids and classes so `styles.css` and `shell.css` keep applying. A legacy bug is signalled in the lot report, not fixed.
- **Strangler Fig**: `src/dashboard/` keeps running until its replacement lands. Legacy is encapsulated, never extended. New `src/frontend/` code never imports `src/dashboard/`.

## Vocabulary — Martin's

Entities · Use Cases · Interface Adapters · Main. An abstraction owned by an inner layer is a **Gateway** (interface); its implementation lives in Interface Adapters. A **Controller** is the *input* adapter (DOM event → use case call), as in Martin; the presenter is the output.

## Layout

```
src/frontend/
├── main/<page>.main.ts                    # Composition root of one page — wires and mounts
├── shared/foundation/                     # Frontend kernel (lot 244) — see the frontend-architecture skill
├── shared/                                # Pure helpers used by 2+ modules
└── modules/<boundedContext>/
    ├── <boundedContext>.composition.ts    # Logically Main: instantiates this module's gateways and use cases
    ├── entities/                          # Types, value objects, schemas, guards, gateway contracts
    ├── usecases/                          # One intention = one use case
    └── interface-adapters/
        ├── gateways/                      # *.http.gateway.ts · *.realtime.gateway.ts · *.storage.gateway.ts
        ├── presenters/                    # *.presenter.ts
        ├── viewModels/                    # *.viewModel.ts
        ├── views/                         # *.view.ts
        └── controllers/                   # *.controller.ts
```

## Dependency rule

```
entities ← usecases ← interface-adapters ← composition / main
```

- `entities/` and `usecases/` know nothing of the DOM, `fetch`, `WebSocket`, `localStorage`, timers, translations or HTML.
- A module **never imports another module**. Code needed by 2+ modules moves to `src/frontend/shared/` in the lot that first needs it.
- `src/frontend/` **never imports server code** (`src/modules`, `src/shared`, `src/main`, `src/cli`, …). A type shared with the server is re-declared, and the payload is validated with Zod at the gateway boundary.
- A `<boundedContext>.composition.ts` is imported only by `src/frontend/main/*.main.ts`, never by its own layers, never by another module.

## Components

### Entities

- Types, value objects, Zod schemas, guards, gateway contracts. Naming as in the backend: `<concept>.ts`, `<concept>.valueObject.ts`, `<concept>.schema.ts`, `<concept>.guard.ts`, `<concept>.gateway.ts`.
- Interface or class — decide by behavior: a value object guarding an invariant or carrying behavior is a **class** (private constructor, `static create`, readonly state). A pure read-model with no behavior stays a `readonly` type. Adding behavior to a read-model promotes it to a class.
- Legacy helpers that hold business rules (SLA, priority, grade, idle age) land here or in use cases, not in presenters.

### Use cases

- One intention = one use case = **one file**, `<action><Subject>.usecase.ts` (oxlint `max-classes-per-file` and `src/tests/units/architecture/useCaseFiles.test.ts`). An input type shared by several use cases lives in `entities/`, never in one of them.
- Implements the foundation's use case contract; **dependencies by constructor**, as gateway contracts (never the whole composition, never a service locator).
- Throws on violation; lets gateway errors propagate unchanged.
- Owns page state when state is needed (or a small store owned by the composition root) — never module-level mutable variables in views or controllers.

### Gateways (Anti-Corruption Layer)

- Contract in `entities/`, implementation in `interface-adapters/gateways/<subject>.<transport>.gateway.ts` with transport `http`, `realtime` or `storage`.
- Go through the foundation's HTTP client, realtime client and storage port — not raw `fetch`, `new WebSocket` or `localStorage` (these are I/O boundaries the tests replace).
- Parse the upstream payload with a guard, map it to the module's own type. **The DTO never crosses the gateway.** An invalid payload or a failed request becomes an error the use case can propagate (use the foundation's error type when it provides one).

### Presenters

- `<intent>.presenter.ts`, implements the foundation's presenter contract. Name by **intent** (`QueueSummaryPresenter`), not by subject + layer, when a module has several.
- Owns **all** presentation logic: every word (through the translator port, en/fr), every format (dates, durations, sizes, token counts), every conditional label, every CSS class or state the view must apply, every `data-action` the view must expose.
- A screen with no entity (a form, static chrome) still has a presenter: choosing words is presentation logic, and this is the layer where it is tested without a DOM.

### View models

- `<intent>.viewModel.ts` in `viewModels/`: plain `readonly` data, produced by a presenter, consumed by a view. Never declared inline in the presenter file.
- A type that a presenter consumes (its input) is not a view model: it is the use case result or an entity type, and stays in `entities/` or next to the use case.

### Views — Humble Objects

`<intent>.view.ts` exports pure functions `(viewModel) => html` built with the foundation's escaping `html` template.

A view may contain, and only:

- interpolation of view-model fields;
- composition of other views, including mapping over a view-model list;
- a branch on a discriminant the presenter already computed (`status`, `isEmpty`, `kind`) to choose which sub-view to render — closed with an exhaustiveness check;
- `data-action` and `data-*` attributes whose values come from the view model.

A view never: reads or writes the DOM, translates, formats, computes, imports a use case, gateway, presenter or controller, or holds state.

### Controllers

`<intent>.controller.ts` — the thin input adapter:

- binds DOM events through the foundation's **`data-action` delegation** helper;
- turns an event into a use case call, then presents the result and mounts the view through the foundation's **patch** helper (focus and in-flight clicks survive polling);
- holds no business rule, no presentation logic, no translation.

### Composition roots

- `<boundedContext>.composition.ts` instantiates the module's concrete gateways and use cases (it is logically Main, colocated).
- `src/frontend/main/<page>.main.ts` is the page's single entry point: creates the cross-cutting services (HTTP client, realtime client, scheduler, translator, storage), pulls in the compositions, mounts controllers. Instantiation happens nowhere else.

## No globals, no inline handlers

- No `window.X = …`, no `onclick=` / `onchange=` in markup, no `<script>` blocks carrying behavior. Events go through `data-action` + delegation.
- Browser globals (`window`, `document`, `navigator`, `localStorage`, `sessionStorage`, `fetch`, `WebSocket`, `setInterval`, `setTimeout`, `Notification`) are reached only by the foundation and by `main/`; everything else receives what it needs by injection. Timers go through the foundation scheduler (testable clock).

## Naming

All `coding-standards.md` rules apply: full words, camelCase files with layer suffix, `@/` alias + `.js` extension, no barrels, no `as Type`, `null` not `undefined` in domain types, `async/await` only, branded types for primitives that carry meaning.

| Layer | Suffix | Example |
|-------|--------|---------|
| Page composition root | `.main.ts` | `stats.main.ts` |
| Module composition | `.composition.ts` | `reviewQueue.composition.ts` |
| Value object | `.valueObject.ts` | `reviewSla.valueObject.ts` |
| Gateway contract | `.gateway.ts` | `pendingReviews.gateway.ts` |
| Gateway implementation | `.<transport>.gateway.ts` | `pendingReviews.http.gateway.ts` |
| Use case | `.usecase.ts` | `loadQueue.usecase.ts` |
| Presenter | `.presenter.ts` | `queueSummary.presenter.ts` |
| View model | `.viewModel.ts` | `queueSummary.viewModel.ts` |
| View | `.view.ts` | `queueSummary.view.ts` |
| Controller | `.controller.ts` | `reviewQueue.controller.ts` |
| Builder (tests) | `.builder.ts` | `pendingReview.builder.ts` |

## Styling and accessibility

- Keep `styles.css` and `shell.css`. No CSS framework, no inline `style=` for what a class can carry, no hard-coded color in new CSS — use the existing custom properties (`dashboard-styling` skill).
- The DOM a lot reproduces is the legacy DOM. The rules below apply to markup a lot writes **new**; a legacy accessibility defect is signalled in the report, not fixed (zero functional change):
  - something clickable is a `<button>` (or a link), not a `<div>` with a `data-action`;
  - color never carries information alone — a status also has a text or an icon;
  - a live region (`role="status"`) exists before its content and is filled under condition;
  - animations stop under `prefers-reduced-motion`.

## Blocking anti-patterns

- Business or presentation logic in a view or a controller.
- A view touching the DOM, translating, formatting, or importing a presenter, use case or gateway.
- A presenter written as a loose function, or a view model declared inline in the presenter file.
- Raw `fetch` / `WebSocket` / `localStorage` / timers outside the foundation and `main/`.
- An upstream DTO crossing the gateway (Conformist).
- A module importing another module, or `src/frontend` importing server code or `src/dashboard`.
- Instantiating a concrete class outside a composition file or `main/`; a use case receiving the whole composition instead of its gateway contracts.
- `window.X = …`, inline `on*=` handlers, module-level mutable state in views or controllers.
- A new feature or a behavior change slipped into a migration lot.
- A new dependency other than `vite` without justification in the PR and the report.
