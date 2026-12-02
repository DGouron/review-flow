---
paths:
  - "src/tests/**"
---

# Test Data — Builders, Not Factories

Applies to every test of the repository, backend and frontend. This is the one place where an imported rule overrides an older ReviewFlow convention (`src/tests/factories/`).

## Rule

- New test data is built with **builders**: fluent classes extending `EntityBuilder` (`src/tests/builders/entityBuilder.ts`).
- **No new factory.** Do not add a file to `src/tests/factories/`, and do not add a `createX(overrides)` helper anywhere.
- Existing factories stay until **lot 256** converts them. A test you touch for another reason keeps its factory — converting it is lot 256's scope, not yours (`scope-discipline.md`).

## The base class

`src/tests/builders/entityBuilder.ts` is authoritative. The reference shape it implements:

```typescript
export abstract class EntityBuilder<Props, Entity> {
  protected props: Props;

  constructor(defaultProps: Props) {
    this.props = structuredClone(defaultProps);
  }

  abstract build(): Entity;

  buildMany(count: number): Entity[] {
    return Array.from({ length: count }, () => this.build());
  }
}
```

If the file and this page differ, the file wins and this page is the one to fix.

## Builder contract

One builder per entity, value object, view model input or DTO under test.

| # | Rule |
|---|------|
| 1 | Lives in `src/tests/builders/<subject>.builder.ts`, class named `<Subject>Builder` |
| 2 | Extends `EntityBuilder<Props, Entity>` — `Props` is the mutable internal shape, `Entity` what `build()` returns (often the same type for a plain data shape) |
| 3 | **Valid defaults** in `super({ ... })`: `new XBuilder().build()` alone returns a realistic, coherent object |
| 4 | **One `withX()` per useful variation**, returning `this`. Name the variation by intent (`withNoReviewer()`, `withBlockingIssues(3)`) rather than by field when a business name exists |
| 5 | `withX()` **copies** what it receives (`[...list]`, `{ ...object }`) — never store the caller's reference |
| 6 | `build()` returns a **deep copy** of `props` — two `build()` calls share no mutable reference |
| 7 | **No I/O, no randomness, no clock** (`Date.now()`, `new Date()`, `Math.random()`, `crypto.randomUUID()`): fixed literals only, otherwise tests become flaky |
| 8 | Domain rules still apply: `null` for absence (never `undefined`), branded types built through their constructor or guard, no `as Type` |

## Example

Illustrative subject — use the real type of the module under test.

```typescript
// src/tests/builders/pendingReview.builder.ts
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';
import type { PendingReview } from '@/frontend/modules/reviewQueue/entities/pendingReview.js';

export class PendingReviewBuilder extends EntityBuilder<PendingReview, PendingReview> {
  constructor() {
    super({
      projectPath: 'acme/api',
      mergeRequestNumber: 42,
      title: 'Add rate limiting',
      assignee: 'alice',
      openedAt: '2026-01-15T09:00:00.000Z',
    });
  }

  withNoAssignee(): this {
    this.props.assignee = null;
    return this;
  }

  withMergeRequestNumber(mergeRequestNumber: number): this {
    this.props.mergeRequestNumber = mergeRequestNumber;
    return this;
  }

  build(): PendingReview {
    return structuredClone(this.props);
  }
}
```

```typescript
const unassigned = new PendingReviewBuilder().withNoAssignee().build();
const queue = new PendingReviewBuilder().buildMany(3);
```

## Why builders

| Builder | Factory `createX(overrides)` |
|---------|------------------------------|
| The chain screams intent (`withNoAssignee()`) | An opaque override object, re-read every time |
| Named variations reused across tests | Every test rewrites the same override block |
| `build()` isolates copies — no reference leaks between tests | A naive spread shares nested objects |
| One way to build test data across the repo | Ad hoc signatures proliferate |
| `buildMany(n)` for free | Re-wired by hand |

## Blocking anti-patterns

- A new file in `src/tests/factories/`, or a `createX(overrides)` / `defineBuilder(defaults)` helper (a factory dressed as a builder).
- The same inline fixture literal duplicated across tests — extract a builder.
- A `withX()` storing the incoming reference without copying it.
- A builder reading the clock or generating random values.
- A builder outside `src/tests/builders/`.
- Converting an existing factory outside lot 256.
