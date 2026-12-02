---
paths:
  - "src/frontend/**"
  - "src/tests/units/frontend/**"
  - "src/tests/acceptance/frontend/**"
  - "src/tests/stubs/frontend/**"
---

# Frontend Testing Strategy — Detroit School

How `src/frontend/` is tested. Companion of `frontend-coding-standards.md` (structure) and `test-data-builders.md` (test data). The general rules of `CLAUDE.md` § Testing apply: Vitest, `yarn test:ci`, RED → GREEN → REFACTOR, tests in English, 80% coverage thresholds (they apply to `src/frontend/**`).

## Doctrine

Test the **observable result** (state), not the interactions.

- Replace **I/O boundaries only**: HTTP, realtime (WebSocket), browser storage, clock/timers, DOM.
- Never replace an internal collaborator (a use case calling another, a presenter, an entity).
- Doubles are **classes implementing the contract** — never `vi.fn()` for a gateway.
- Test data comes from **builders**, never from a new factory.
- One behavior per test, happy path first, edge cases after.

> Sociable testability is an architecture measure: a test that needs to mock an internal collaborator is the coupling speaking. Fix the structure, not the test.

## Where tests live

| Kind | Location |
|------|----------|
| Unit and slice tests | `src/tests/units/frontend/` mirroring `src/frontend/` |
| Acceptance (outer loop SDD) | `src/tests/acceptance/frontend/<spec>-<slug>.acceptance.test.ts` |
| Stub gateways | `src/tests/stubs/frontend/<subject>.stub.ts` |
| Builders | `src/tests/builders/<subject>.builder.ts` |

The legacy tests of `src/tests/units/dashboard/` stay untouched until their lot deletes the legacy code (lot 254).

## Coverage matrix by layer

| Under test | Tool | Doubles |
|------------|------|---------|
| Entity, value object, guard | Vitest, `node` environment | builders |
| Use case + presenter (**slice**) | Vitest, `node` | stub gateways (good path + failing path) injected by constructor; translator stub; builders |
| Presenter with no use case feeding it (static chrome, form labels, local state) | Vitest, `node` | translator stub; builders |
| View | Vitest, `node` — call the function, assert the HTML string | view models built inline or by a builder |
| HTTP gateway | Vitest, `node` | an injected fake `fetch` (or the foundation's HTTP client seam); **no MSW** |
| Realtime / storage gateway | Vitest, `node` | the foundation's realtime / storage test seam |
| Controller | the foundation's DOM seam (decided by lot 244) | stub gateways, real use cases and presenters |
| Composition root (`*.composition.ts`, `*.main.ts`) | not unit-tested | covered by acceptance and `yarn build` |
| Foundation | its own tests, written by lot 244 | — |

The default environment is `node`. A DOM library (happy-dom or similar) is allowed only where lot 244 justified it, and only for the tests that need it.

## The slice is the unit under test

When a use case produces what a presenter puts into words, test the behavior **once**: drive the use case with stub gateways, present its result, assert the **view model**. Not one use case test plus one presenter test.

- Two tests per layer pin the split: moving a computation from presenter to use case breaks tests that say nothing about the screen. One slice test keeps where a rule runs an internal detail.
- Name the file after the **behavior**, at the module's root in the mirror: `src/tests/units/frontend/modules/<boundedContext>/<behavior>.test.ts` — not under `usecases/` or `presenters/`, which would send the reader to the wrong layer.
- The criterion, not zeal: a presenter that no use case feeds (static chrome, a form, local state) keeps its own presenter test.
- A test that only executes code without asserting the view model is not a slice test.

## Doubles — classes, never `vi.fn()`

```typescript
// src/tests/stubs/frontend/pendingReviews.stub.ts — illustrative contract
export class StubPendingReviewsGateway implements PendingReviewsGateway {
  constructor(private readonly reviews: PendingReview[]) {}

  async fetchPendingReviews(): Promise<PendingReview[]> {
    return this.reviews;
  }
}

export class FailingPendingReviewsGateway implements PendingReviewsGateway {
  async fetchPendingReviews(): Promise<never> {
    throw new Error('network error');
  }
}
```

A recording stub (it stores what it received, the test reads it as state) is allowed for a boundary that has no return value worth asserting — the payload sent to an endpoint, the message pushed to storage. Reading what left for the I/O boundary is not an interaction assertion on an internal collaborator.

## What a view assertion looks at

- Text the user reads, and attributes something actually reads: `data-action` and its `data-*` payload (the controller reads them), ids and classes (the CSS or the controller targets them).
- An attribute nothing reads is not an observable — asserting it compares a literal with itself.
- No whole-markup snapshot: it pins formatting, not behavior, and turns every legacy-parity diff into noise.
- Escaping is a foundation guarantee tested once there; a view test does not re-test it.

## Parity with the legacy dashboard

Migration lots promise zero functional change. Pin it where it is cheap:

- the acceptance test of a lot has one `describe` per spec Rule and one `it` per Scenario — the parity behaviors;
- when the legacy module already has a test in `src/tests/units/dashboard/`, read it first: its cases are the parity checklist, ported in spirit to the new layer that owns the behavior;
- same texts en/fr: assert the translated strings through the real translation table of the module (or the translator stub when the key is the subject).

## Clock and timers

The clock is an I/O boundary. Polling and relative times go through the foundation scheduler and its testable clock. Freeze time only when an assertion depends on it, and build the instant in local time (`new Date(2026, 0, 15, 12)`) when the code formats a calendar date.

## Blocking anti-patterns

- `vi.fn()` / `vi.mock` to fake a gateway (write a stub class of the contract).
- `vi.mock` of an internal module (use case, presenter, entity, view).
- Interaction assertions (`toHaveBeenCalledWith`) on internal logic.
- MSW anywhere.
- A new factory for test data (see `test-data-builders.md`).
- A use case test plus a presenter test where one slice test would read the behavior.
- A whole-HTML snapshot, or an assertion on an attribute nothing reads.
- A new frontend test importing `src/dashboard/` legacy code.
- A DOM environment for a test that does not touch the DOM.
