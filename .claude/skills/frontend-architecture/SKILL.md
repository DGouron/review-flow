---
name: frontend-architecture
description: Clean Architecture (Robert C. Martin) tactical guide for the TypeScript vanilla dashboard in src/frontend/. Use when creating or migrating a frontend module, entity, use case, gateway, presenter, view model, view, controller or composition root. Frontend counterpart of the architecture (clean-architecture) skill. Describes the frontend foundation by role and points to src/frontend/shared/foundation/ for the exact API.
---

# Frontend Clean Architecture — Tactical Guide

## Persona

Read `.claude/roles/architect.md` — adopt this profile and follow all its rules.

## Scope and status

Frontend counterpart of the `architecture` skill (`.claude/skills/clean-architecture/`). Strategic splitting (bounded contexts, language) comes from the `ddd` skill; this skill covers the tactics inside a module of `src/frontend/`.

| Situation | Requirement |
|-----------|-------------|
| New frontend module, or a legacy page being migrated | 100% target structure |
| Fix on the dashboard | Fix it in `src/frontend/` (the legacy `src/dashboard/` was deleted by lot 254) |
| Fix on legacy code not migrated yet | Exempted — legacy is encapsulated, never extended |

Binding sources, in this order: `CLAUDE.md` → `.claude/rules/coding-standards.md` → `.claude/rules/frontend-coding-standards.md` + `frontend-testing-strategy.md` → `docs/plans/244-frontend-clean-architecture-migration.plan.md` → this skill. This skill explains; the rules decide.

## Core principle

> "The architecture should scream the intent of the system." — Robert C. Martin

```
┌──────────────────────────────────────────────────────────────┐
│ Main            main/<page>.main.ts · <module>.composition.ts │  ← wires, instantiates, mounts
├──────────────────────────────────────────────────────────────┤
│ Interface       gateways · presenters · view models ·         │
│ Adapters        views (humble) · controllers                  │
├──────────────────────────────────────────────────────────────┤
│ Use Cases       one intention = one class                     │
├──────────────────────────────────────────────────────────────┤
│ Entities        types, value objects, guards, gateway contracts│
└──────────────────────────────────────────────────────────────┘
```

**Dependency Rule**: dependencies point inward. Entities and use cases know nothing of the DOM, `fetch`, `WebSocket`, storage, timers, translations or HTML.

## Module structure

```
src/frontend/modules/<boundedContext>/
├── <boundedContext>.composition.ts          # instantiates this module's gateways + use cases
├── entities/
│   ├── <concept>.ts                         # type or entity
│   ├── <concept>.valueObject.ts             # class when it guards an invariant
│   ├── <concept>.schema.ts                  # Zod schema of the upstream payload
│   ├── <concept>.guard.ts                   # boundary validation
│   └── <concept>.gateway.ts                 # gateway contract (interface)
├── usecases/
│   └── <action><Subject>.usecase.ts
└── interface-adapters/
    ├── gateways/    <subject>.http.gateway.ts · <subject>.realtime.gateway.ts · <subject>.storage.gateway.ts
    ├── presenters/  <intent>.presenter.ts
    ├── viewModels/  <intent>.viewModel.ts
    ├── views/       <intent>.view.ts
    └── controllers/ <intent>.controller.ts
```

Pages: `src/frontend/main/<page>.main.ts` (`setup`, `stats`, `app`). Shared pure helpers used by 2+ modules: `src/frontend/shared/`.

## The foundation — by role

`src/frontend/shared/foundation/` is the frontend kernel built by lot 244. It owns every contact with the browser and the contracts every module implements. **This table names roles, not signatures: open the foundation and read the exact names, parameters and test seams before using one.**

| Role | What it gives a module | Who uses it |
|------|------------------------|-------------|
| HTML template + escaping | A tagged template that escapes every interpolated value; the only way a view builds markup | views |
| DOM patch (successor of `domPatch.js`) | Mounts a view's HTML into a container without destroying focus or in-flight clicks during polling | controllers |
| `data-action` event delegation | One listener per container, dispatching on the `data-action` attribute; replaces `window.X` + inline handlers | controllers |
| HTTP client | `fetch` behind a seam tests can replace | HTTP gateways |
| Realtime client | The dashboard WebSocket behind a seam (subscribe to message types, reconnect) | realtime gateways |
| Scheduler | Polling and timeouts with a testable clock | controllers, main |
| Translator port | en/fr lookup for the presenters | presenters |
| Browser storage port | `localStorage` behind a seam | storage gateways |
| UseCase / Presenter contracts | The shapes use cases and presenters implement | use cases, presenters |

Test data base: `src/tests/builders/entityBuilder.ts` (see `.claude/rules/test-data-builders.md`).

If a module needs a browser capability the foundation does not offer, it does not reach for the global: it stops and asks for a foundation addition (or adds it in `shared/foundation/` with its own tests when its lot owns that change).

## Components

### Entity

Pure rules, no browser. A value object that guards an invariant is a class; a read-model without behavior is a `readonly` type.

```typescript
// entities/reviewSla.valueObject.ts — illustrative
export class ReviewSla {
  private constructor(private readonly idleHours: number, private readonly limitHours: number) {}

  static create(idleHours: number, limitHours: number): ReviewSla {
    if (idleHours < 0 || limitHours <= 0) throw new Error('Invalid SLA');
    return new ReviewSla(idleHours, limitHours);
  }

  get isBreached(): boolean {
    return this.idleHours > this.limitHours;
  }
}
```

### Use case

A class implementing the foundation's use case contract, dependencies as gateway contracts by constructor, one public entry point. It throws on violation and lets gateway errors propagate.

```typescript
// usecases/loadQueue.usecase.ts — illustrative; the contract name comes from the foundation
export class LoadQueueUseCase {
  constructor(private readonly pendingReviewsGateway: PendingReviewsGateway) {}

  async execute(): Promise<PendingReview[]> {
    const reviews = await this.pendingReviewsGateway.fetchPendingReviews();
    return reviews.filter((review) => review.assignee !== null);
  }
}
```

### Gateway — contract in `entities/`, ACL in `interface-adapters/gateways/`

The implementation goes through the foundation's HTTP / realtime / storage client, parses the payload with a guard, and maps it to the module's type. The upstream DTO never crosses the gateway: if the server renames a field, only the gateway changes.

### Presenter

A class (the `enforce-presenter-class.sh` hook requires a class ending with `Presenter`) implementing the foundation's presenter contract. It chooses every word through the translator port, every format, every conditional label, every CSS class and `data-action` the view will print. Several small presenters per module, named by intent, beat one catch-all.

### View model

Plain `readonly` data in `viewModels/<intent>.viewModel.ts`: strings ready to print, booleans and discriminants already decided, lists of child view models.

### View — Humble Object (Clean Architecture ch. 23)

A pure function `(viewModel) => html`. It interpolates, composes sub-views, maps over lists, and branches only on a discriminant the presenter computed. Nothing else.

```typescript
// views/queueSummary.view.ts — illustrative; `html` is the foundation's escaping template
export const queueSummaryView = (viewModel: QueueSummaryViewModel) => html`
  <section id="queue-summary" class="${viewModel.sectionClassName}">
    <h2>${viewModel.title}</h2>
    ${viewModel.isEmpty
      ? html`<p class="empty-state">${viewModel.emptyMessage}</p>`
      : viewModel.items.map((item) => queueItemView(item))}
    <button type="button" data-action="refresh-queue">${viewModel.refreshLabel}</button>
  </section>
`;
```

The view never reads the DOM, translates, formats, computes, or imports a presenter, use case, gateway or controller. Everything it may do is listed in `frontend-coding-standards.md` § Views.

### Controller — the input adapter

Binds `data-action` events through the foundation's delegation helper, calls the use case, presents the result, mounts the view with the patch helper. If a controller grows an `if` about the domain or a string to show, that logic belongs to a use case or a presenter.

### Composition

```
main/<page>.main.ts
  ├─ creates cross-cutting services: HTTP client, realtime client, scheduler, translator, storage
  ├─ builds each module through its <boundedContext>.composition.ts (gateways + use cases)
  └─ mounts the controllers on their containers
```

`<boundedContext>.composition.ts` is logically Main: it may instantiate concretes, it is imported only by `main/`, and it imports inward only.

## Data flow

```
DOM event ─data-action─▶ Controller ─▶ UseCase.execute() ─▶ Gateway (ACL) ─▶ foundation HTTP / realtime / storage
                              │                 │
                              │                 └─ result ─▶ Presenter ─(translator)─▶ ViewModel
                              └──────────── patch(container, view(viewModel)) ◀───────────┘
```

## Migrating a legacy page (Strangler Fig)

1. For a migration, read the legacy files listed for your lot in the master plan, and their tests in `src/tests/units/dashboard/` (deleted by lot 254: `git show <commit>^:<path>`): they are the parity checklist.
2. Write the lot spec: its Rules are the behaviors to preserve.
3. Acceptance test first (RED), then inside-out: entities → use cases → presenters → views → gateways → controllers → composition root.
4. Same ids, classes, texts and endpoints. A legacy bug goes in the report.
5. The migrated page replaces its legacy HTML at the same URL; the legacy files go away in lot 254.

Known cross-lot seams (`formatBytes`, `formatIdleAge` + SLA, density preference, `formatTokenCount`, `drawGradeTrendChart`) move to `src/frontend/shared/` in the lot that first needs them.

## Testing

Detroit school, stub classes for gateways, builders for data, the use case + presenter **slice** asserted on the view model, views asserted on their HTML, HTTP gateways with an injected fake `fetch`. Details: `.claude/rules/frontend-testing-strategy.md`.

## Anti-patterns

- Logic in a view or a controller.
- A presenter as a loose function; a view model inline in the presenter file.
- `fetch`, `WebSocket`, `localStorage`, timers or `document` used outside the foundation and `main/`.
- An upstream DTO typed as the module's entity (Conformist).
- A module importing another module, or server code.
- `new` of a concrete class outside a composition file or `main/`.
- `window.X = …`, inline `on*=` handlers, module-level mutable state.
- Inventing a foundation API instead of reading `src/frontend/shared/foundation/`.

## References

- *Clean Architecture* (Robert C. Martin, 2017) — ch. 22 (The Clean Architecture), 23 (Presenters and Humble Objects), 26 (The Main Component)
- *Dependency Injection Principles, Practices, and Patterns* (Mark Seemann, Steven van Deursen, 2019) — Composition Root
- Martin Fowler, *StranglerFigApplication* (2004)
- `docs/plans/244-frontend-clean-architecture-migration.plan.md` — the migration contract
- Skills: `architecture` (backend counterpart), `ddd`, `tdd`, `anti-overengineering`, `dashboard-styling`
