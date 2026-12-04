---
name: typescript
description: TypeScript best practices for ReviewFlow — utility types, narrowing, discriminated unions with exhaustiveness, Zod guards through the `createGuard` foundation, branded types, `null` for absence. Use when dealing with type transformations, removing a type assertion (`as`, `!`), validating external data at a boundary, or improving type safety.
triggers:
  - "type guard"
  - "utility type"
  - "type assertion"
  - "as Type"
  - "as unknown"
  - "non-null assertion"
  - "Partial<"
  - "Pick<"
  - "Omit<"
  - "type.*safe"
  - "zod.*schema"
  - "branded type"
---

# TypeScript Best Practices

**Project rules first** (`CLAUDE.md` § Code Quality, `.claude/rules/coding-standards.md` § TypeScript): no `any`, no `as Type` / `as unknown as Type`, no `!`, `null` for intentional absence (`undefined` banned in domain types), branded types for meaningful primitives, Zod schemas at boundaries with types derived by `z.infer`. This skill shows how to live with those rules; it never relaxes them.

Voice: Robert (`.claude/skills/robert/SKILL.md`).

## When to activate

- Removing a type assertion (`as Type`) or a non-null assertion (`!`)
- Working with partial or transformed data structures
- Validating unknown data at a boundary (webhook payload, CLI output, HTTP response, file on disk)
- Modelling a closed set of outcomes or states
- Improving type safety in existing code

---

## Utility types (priority over type assertions)

**Prefer TypeScript's built-in utility types over type assertions** to express partial or transformed types safely.

Documentation: https://www.typescriptlang.org/docs/handbook/utility-types.html

| Type | Description | Example |
|------|-------------|---------|
| `Partial<T>` | All properties optional | `Partial<ProjectConfig>` |
| `Required<T>` | All properties required | `Required<Partial<ProjectConfig>>` |
| `Pick<T, K>` | Select properties | `Pick<ReviewJob, 'jobId' \| 'status'>` |
| `Omit<T, K>` | Exclude properties | `Omit<ReviewJob, 'jobId'>` |
| `Record<K, V>` | Object with given keys and values | `Record<Platform, number>` |
| `ReturnType<T>` | Return type of a function | `ReturnType<typeof buildReviewSummary>` |
| `Parameters<T>` | Parameter tuple of a function | `Parameters<typeof buildReviewSummary>` |
| `Awaited<T>` | Unwrap a promise | `Awaited<ReturnType<ThreadFetchGateway['fetch']>>` |
| `NonNullable<T>` | Exclude `null` and `undefined` | `NonNullable<ReviewContext \| null>` |
| `Readonly<T>` | All properties readonly | `Readonly<ReviewContext>` (view models are `readonly`) |

```typescript
// Forbidden: type assertion
const partialConfig = rawConfig as Partial<ProjectConfig>;

// Correct: type the parameter with a utility type
function updateProjectConfig(changes: Partial<ProjectConfig>): ProjectConfig { /* ... */ }
function describeJob(job: Pick<ReviewJob, 'jobId' | 'status'>): string { /* ... */ }
function createJob(fields: Omit<ReviewJob, 'jobId'>): ReviewJob { /* ... */ }
```

---

## Guards — validate unknown data at the boundary

Data that crosses a boundary is `unknown` until a guard says otherwise. In ReviewFlow a guard is a Zod schema wrapped by the foundation (`src/shared/foundation/guard.base.ts`), never a hand-written cast.

### The project pattern: schema + `createGuard`

```typescript
// src/modules/review-execution/entities/reviewContext/reviewContext.schema.ts
export const reviewContextSchema = z.object({ /* ... */ });

// src/modules/review-execution/entities/reviewContext/reviewContext.guard.ts
import type { ReviewContext } from '@/modules/review-execution/entities/reviewContext/reviewContext.js';
import { reviewContextSchema } from '@/modules/review-execution/entities/reviewContext/reviewContext.schema.js';
import { createGuard } from '@/shared/foundation/guard.base.js';

export const reviewContextGuard = createGuard<ReviewContext>(reviewContextSchema, 'reviewContext');
```

`createGuard` gives `isValid` (a type predicate), `parse` (throws with the instigator in the message), `safeParse`, and their collection variants plus `filterCollection` (valid items + rejected items with their issues). Use them:

```typescript
if (reviewContextGuard.isValid(payload)) {
  return payload; // ReviewContext here
}

const context = reviewContextGuard.parse(payload); // throws "[reviewContext] Validation failed: …"

const { valid, rejected } = reviewContextGuard.filterCollection(lines);
```

Types come from the schema when the schema is the source (`type ReviewContext = z.infer<typeof reviewContextSchema>`), so the type and the runtime check cannot drift.

### A hand-written predicate, when Zod is overkill

Narrow with `typeof`, `in` and `Array.isArray` — never with `as`:

```typescript
function hasMergeRequestNumber(value: unknown): value is { mergeRequestNumber: number } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'mergeRequestNumber' in value &&
    typeof value.mergeRequestNumber === 'number'
  );
}
```

Since TypeScript 4.9, `'key' in value` narrows `value` to an object with that key, so `value.mergeRequestNumber` is readable without a cast. A predicate that grows beyond a couple of fields is a schema.

---

## Narrowing techniques

### `typeof`

```typescript
function formatDuration(value: string | number): string {
  if (typeof value === 'string') return value;
  return `${value} ms`;
}
```

### `instanceof` — errors arrive as `unknown`

```typescript
try {
  await threadFetch.fetch(mergeRequestNumber);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  logger.warn({ message }, 'thread fetch failed');
}
```

### `in`

```typescript
type GitLabEvent = { object_kind: 'merge_request'; /* ... */ };
type GitHubEvent = { pull_request: { number: number }; /* ... */ };

function eventNumber(event: GitLabEvent | GitHubEvent): number {
  if ('pull_request' in event) return event.pull_request.number;
  return extractGitLabNumber(event);
}
```

### Discriminated unions — with an exhaustiveness check

Expected outcomes are values, not exceptions; a violated invariant throws (`BusinessRuleViolation`, `src/shared/foundation/`). A `never` check makes the compiler fail when a new case is added and not handled:

```typescript
type ReviewOutcome =
  | { status: 'success'; report: ReviewReport }
  | { status: 'failed'; reason: string }
  | { status: 'cancelled' };

function describeOutcome(outcome: ReviewOutcome): string {
  switch (outcome.status) {
    case 'success':
      return `review published (${outcome.report.score})`;
    case 'failed':
      return `review failed: ${outcome.reason}`;
    case 'cancelled':
      return 'review cancelled';
    default:
      return assertNever(outcome);
  }
}

function assertNever(value: never): never {
  throw new Error(`Unhandled case: ${JSON.stringify(value)}`);
}
```

The same check closes a view's branch on a presenter-computed discriminant in `src/frontend/` (`frontend-coding-standards.md` § Views).

### Optional chaining and nullish coalescing

```typescript
const assignee = trackedReviewRequest.assignment?.username ?? null;
```

`??` keeps `0` and `''`; `||` does not — pick on purpose. Convert a library's `undefined` to `null` at the boundary, so the domain only ever sees `null`.

---

## Branded types — no primitive obsession

```typescript
type MergeRequestId = string & { readonly __brand: 'MergeRequestId' };
```

Zero runtime cost. Build a branded value through its schema (`z.string().brand<'MergeRequestId'>()`) or a value object's `create`, never by casting a raw string at the call site. A function taking `(projectId: string, mergeRequestId: string)` can be called in the wrong order; a function taking `(projectId: ProjectId, mergeRequestId: MergeRequestId)` cannot.

---

## Combining utility types

```typescript
type SerializableJob = Pick<ReviewJob, 'jobId' | 'status' | 'createdAt'>;
type PublicProjectConfig = Omit<ProjectConfig, 'webhookSecret'>;
type ProjectConfigUpdate = Partial<Omit<ProjectConfig, 'projectPath'>>;

type BuildSummaryInput = Parameters<typeof buildReviewSummary>[0];
type FetchedThreads = Awaited<ReturnType<ThreadFetchGateway['fetch']>>;
```

---

## Anti-patterns

```typescript
// Never: type assertions
const context = payload as ReviewContext;
const id = value as string;
const result = data as unknown as ExpectedType;

// Never: non-null assertions
const element = document.getElementById('queue')!;
reviewRequest.assignment!.username;

// Never: any
const data: any = await fetchPayload();

// Never in a domain type: undefined
type TrackedReviewRequest = { reviewer?: string }; // use reviewer: string | null

// Instead: unknown + a guard
const data: unknown = await fetchPayload();
if (reviewContextGuard.isValid(data)) {
  // data is ReviewContext here
}
```

A needed assertion means the upstream typing is broken: fix it at the boundary (schema, guard, gateway mapping), not at the call site.

---

## Quick reference

| Problem | Solution |
|---------|----------|
| Partial properties | `Partial<T>` |
| Some properties | `Pick<T, K>` |
| Exclude properties | `Omit<T, K>` |
| Unknown external data | Zod schema + `createGuard` |
| A tiny shape check | `typeof` / `in` predicate, no `as` |
| Closed set of outcomes | Discriminated union + `assertNever` |
| Absence | `null` (convert `undefined` at the boundary) |
| A meaningful primitive | Branded type |
| Function return type | `ReturnType<typeof fn>` |
| Promise unwrapping | `Awaited<T>` |
