# Clean Code — worked examples

Full cases referenced from `SKILL.md`. The skill keeps the rules and inline micro-examples; the long before/after cases live here. Sources: *Clean Code* (R. C. Martin), *A Philosophy of Software Design* (J. Ousterhout). Types and names are illustrative ReviewFlow shapes — read the real ones before reusing a snippet.

---

## 1. Reveal system context — `getThem` → `getBlockingThreads`

The code works but says nothing about its intent:

```typescript
function getThem(theList: Thread[]): Thread[] {
  const list1: Thread[] = [];
  for (const item of theList) {
    if (item.severity === 3 && !item.resolved) list1.push(item);
  }
  return list1;
}
```

Same code, renamed — the names collectively document the system:

```typescript
function getBlockingThreads(threads: Thread[]): Thread[] {
  return threads.filter((thread) => thread.isBlocking());
}
```

The reader discovers: there is a review, it has threads, a thread has a severity and a resolution, and some threads block the approval. **A good naming system tells you about the whole context, not just the local function.**

---

## 2. Explanatory variable — extract a non-trivial predicate

The inline predicate forces the reader to decode:

```typescript
if (tracking.state === 'pending-approval' && tracking.openThreads === 0 && grade >= threshold) {
  // ...
}
```

Named variable → the line reads like a sentence:

```typescript
const isReadyForApproval =
  tracking.state === 'pending-approval' && tracking.openThreads === 0 && grade >= threshold;

if (isReadyForApproval) {
  // ...
}
```

Rereading test: read the function aloud as English; wherever you stumble, the prose is broken.

---

## 3. Extract-till-you-drop — before / after

The objective "one thing" test: extract as long as an `Extract Method` is still possible. End state ≈ 3–5 lines, about one level of indentation.

Before — orchestration and detail mixed, several levels of abstraction:

```typescript
function buildReviewerReport(reviews: CompletedReview[], now: Date): ReviewerReport {
  const recent: CompletedReview[] = [];
  for (const review of reviews) {
    if (review.status === 'completed' && daysBetween(review.completedAt, now) < 30) recent.push(review);
  }
  let totalScore = 0;
  for (const review of recent) {
    totalScore += review.score;
  }
  const average = recent.length === 0 ? null : totalScore / recent.length;
  return { count: recent.length, average, generatedAt: now.toISOString() };
}
```

After — the top function at 2 lines, each detail in a named function (stepdown rule: one notch of abstraction below the name):

```typescript
function buildReviewerReport(reviews: CompletedReview[], now: Date): ReviewerReport {
  const recentReviews = reviews.filter((review) => isRecentlyCompleted(review, now));
  return summarize(recentReviews, now);
}

function isRecentlyCompleted(review: CompletedReview, now: Date): boolean {
  return review.status === 'completed' && daysBetween(review.completedAt, now) < RECENT_WINDOW_DAYS;
}

function summarize(reviews: CompletedReview[], now: Date): ReviewerReport {
  return {
    count: reviews.length,
    average: averageScore(reviews),
    generatedAt: now.toISOString(),
  };
}

function averageScore(reviews: CompletedReview[]): number | null {
  if (reviews.length === 0) return null;
  return reviews.reduce((total, review) => total + review.score, 0) / reviews.length;
}
```

**Big functions hide classes**: if extraction gets stuck on shared local variables (mutated by several blocks), a hidden object is emerging → a design pressure, not an obstacle.

---

## 4. Scope-proportional naming (functions and classes)

Function name length is *inversely* proportional to scope. Extract-till-you-drop naturally lengthens private names — that length is information.

```typescript
// public API, called from everywhere → short, abstract name
export function execute(input: TriggerReviewInput): Promise<void> { /* ... */ }

// private, called by execute() → more specific
function enqueueUnlessAlreadyRunning(input: TriggerReviewInput): Promise<void> { /* ... */ }

// deep private, a single caller → long, very precise name
function resolveWorktreePathFromProjectRoot(projectRoot: string): string { /* ... */ }
```

> Conflict to know about: Martin allows `i` or `d` in a one-line scope. ReviewFlow requires full words and **forbids** single-letter names (`coding-standards.md`) → the project rule wins for **variables**. Only the functions and classes half is imported here.

---

## 5. Side effects in pairs — encapsulate acquire / release

Side-effecting functions come in pairs (`acquire`/`release`, `start`/`stop`, `setInterval`/`clearInterval`, create / delete a temp directory) and humans forget the second half. Encapsulate the pair in a function that takes the work as a callback → the caller can no longer forget to release.

Manual pair, latent leak:

```typescript
const workspace = await workspaces.acquire(reviewRequest);
await runReview(workspace);
await workspaces.release(workspace); // skipped when runReview throws
```

The pair is structurally closed:

```typescript
async function withWorkspace<Result>(
  reviewRequest: ReviewRequest,
  work: (workspace: Workspace) => Promise<Result>,
): Promise<Result> {
  const workspace = await workspaces.acquire(reviewRequest);
  try {
    return await work(workspace);
  } finally {
    await workspaces.release(workspace);
  }
}

await withWorkspace(reviewRequest, runReview);
```

Same instinct everywhere: whatever starts a timer, a watcher, a subscription or a child process owns the code that stops it. In `src/frontend/`, timers go through the foundation scheduler, which owns the pair.

---

## 6. DRY loop shape — extract the traversal, pass a function

Beyond literal duplication: the *same loop shape* repeated with different leaf handling.

Two identical traversals, only the leaf handling changes:

```typescript
function countOpenThreads(reviewRequests: TrackedReviewRequest[]): number {
  let count = 0;
  for (const reviewRequest of reviewRequests) for (const thread of reviewRequest.threads) if (!thread.resolved) count++;
  return count;
}
function countBlockingThreads(reviewRequests: TrackedReviewRequest[]): number {
  let count = 0;
  for (const reviewRequest of reviewRequests) for (const thread of reviewRequest.threads) if (thread.isBlocking()) count++;
  return count;
}
```

The traversal is extracted once; the leaf is a parameter — here through a native combinator, which expresses the same intent more readably:

```typescript
function allThreads(reviewRequests: TrackedReviewRequest[]): Thread[] {
  return reviewRequests.flatMap((reviewRequest) => reviewRequest.threads);
}

const openThreadCount = allThreads(reviewRequests).filter((thread) => !thread.resolved).length;
const blockingThreadCount = allThreads(reviewRequests).filter((thread) => thread.isBlocking()).length;
```
