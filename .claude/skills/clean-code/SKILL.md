---
name: clean-code
description: Clean Code guide (Robert C. Martin) to produce and challenge readable, durable, simple, consistent code. Covers naming, functions, comments, smells, refactor heuristics. Complements `/solid` (SOLID principles) and `/anti-overengineering` (YAGNI/KISS). Activate while writing the code in the SUPER GREEN phase of the TDD cycle, and during implementation self-review. The named refactoring moves themselves live in `/refactoring`.
triggers:
  - "clean code"
  - "readability"
  - "code smell"
  - "naming"
  - "intention.?revealing"
  - "boy.?scout"
  - "function too long"
  - "too many arguments"
  - "challenge.*code"
  - "extract.?till"
  - "stepdown"
  - "deep module"
  - "least surprise"
---

# Clean Code — Write & Challenge

Source: *Clean Code* (Robert C. Martin, 2008) + *Clean Coder* (2011). Voice: Robert (`.claude/skills/robert/SKILL.md`).

## When to activate

- **While writing the SUPER GREEN** of the TDD cycle — this is the writing standard, not an after-the-fact cleanup (§ *Application workflow*). Reread the diff before the next RED.
- The REFINING phase, for smells only (duplication, feature envy) — the named move they trigger lives in `/refactoring`.
- Self-review at the end of an implementation (`feature-implementer` Phase 3, `refactoring-craftsman` step 4).
- Code review of a pull request.
- Explicit request to simplify, improve readability, "challenge this code".

## Scope vs neighbouring skills

This skill NEVER duplicates `/solid` or `/anti-overengineering`. It complements them.

| Concern | Skill |
|---|---|
| **Responsibility architecture** (SRP, OCP, LSP, ISP, DIP) | `/solid` |
| **Should a pattern be added at all?** (YAGNI, KISS, pragmatic architecture) | `/anti-overengineering` |
| **Readability, naming, functions, smells, refactor heuristics** | **`/clean-code`** (here) |
| **Which named move to apply, on which signal, executed how** | `/refactoring` |
| A refactoring campaign at goal scale (net, backlog, gate) | `/refactoring-campaign` |
| Type-level safety (utility types, guards, narrowing) | `/typescript` |
| A blind audit of a set of names | `/naming-audit` |

Once the pattern is decided (`/anti-overengineering`) and responsibilities are placed (`/solid`), `/clean-code` makes the intent self-evident.

**Project rules win.** `CLAUDE.md`, `.claude/rules/coding-standards.md` and, in `src/frontend/`, `.claude/rules/frontend-coding-standards.md` beat every heuristic below; where they diverge, the skill says so.

### Deep modules — the module scale (Ousterhout)

Extract-till-you-drop and the stepdown rule operate at the *function* level. Their analogue at the *module* level: a **deep module** hides a lot of functionality behind a *simple* interface (high value / cost ratio), the opposite of a sprawl of tiny blobs with complex interfaces. Ousterhout's operational definition of bad code: **hard to change without introducing bugs**. The mechanics (module boundaries, gateway contracts, the Dependency Rule) belong to `/solid` and `/architecture` — here we keep only the criterion: *a narrow interface that hides a rich implementation*. A gateway contract with one method in front of a whole platform CLI is deep; a use case that exposes its intermediate steps is shallow.

### Why this matters even more with an agent

This skill runs inside an AI harness. Bad code is the most expensive it has ever been: an agent performs well in a good codebase and poorly in a bad one. Deep modules give the agent navigability (it reaches the right code and understands its dependencies); intention-revealing names mean less verbosity and fewer misunderstandings. Delegation model: **design the interface, delegate the implementation** — scrutinize the contract, delegate the inside, keep fine-grained review for the critical modules.

---

## The 5 pillars

### 1. SOLID design — delegated to `/solid`

Activate `/solid` for SRP, OCP, LSP, ISP, DIP. Mentioned here only as a structural reminder: clean code rests on well-placed responsibilities.

### 2. Readability first

> "The ratio of time spent reading to writing code is well over 10:1. We are constantly reading old code as part of the effort to write new code." — Robert C. Martin

#### Operational readability test

Three concrete heuristics to apply in review, before even looking at naming line by line:

- **Reads like prose** (Booch): read the function aloud as English. Wherever you stumble, the prose is broken. `if (reviewRequest.isStale()) reviewRequest.park()` reads like a sentence.
- **Principle of Least Surprise** (Cunningham: "zero WTF per minute") + **double-take test**: if the reader has to *reread* a line, it surprised them → a defect, not a style quirk. Hidden side effects, mystery arguments, abstraction jumps = double-takes.
- **Explanatory variable**: extract any non-trivial predicate into a named variable. `const isReadyForApproval = …; if (isReadyForApproval)` instead of a three-clause inline `&&`. (Full example: `references/examples.md` § 2.)

#### Naming (chap. 2)

- **Intention-revealing**: the name should be enough to understand. If you write a comment to explain it, the name is broken.
  - OK `daysSinceLastReview` — KO `d`, `days`, `elapsed`
  - OK `filterMergedReviewRequests(reviewRequests)` — KO `processRequests(reviewRequests, true)`
- **No disinformation**: `threadList` must be a list, otherwise call it `threads`.
- **Perceptible distinction**: `getActiveReview()` vs `getActiveReviews()` is a time bomb. Prefer `getCurrentReview()` vs `getAllActiveReviews()`.
- **Searchable**: a name you can grep. Even in a three-line loop the index is `index`, not `i`.
- **No encoding**: no Hungarian notation (`strName`, `bIsActive`), no `I` prefix for interfaces, no `Type` suffix on types.
- **Class names = nouns** (`ReviewContext`, `ThreadFetchGateway`), **method names = verbs** (`save`, `fetchByCriteria`).
- **Full words only** (project rule, `coding-standards.md`): no `ex`, `i`, `ctx`, `gw`. Always `existing`, `index`, `context`, `gateway`.
- **Ubiquitous language**: domain names come from `docs/reference/ubiquitous-language.md` (`ReviewRequest` in domain code, not `MergeRequest`/`PullRequest`, which belong to the platform adapters).
- **Reveal system context**: names *collectively* document the whole system, not just the local value. `getThem()` → `getBlockingThreads()` reveals there is a review, threads, a severity. A generic name (`process`, `handle`, `manage`, `getThem`) is an unexpressed domain. (Full example: `references/examples.md` § 1.)
- **Scope-proportional (functions and classes only)**: the length of a function's name is *inversely* proportional to its scope. A public API called from everywhere → short, abstract name (`execute()`). A deep private function with a single caller → long, precise name (`resolveWorktreePathFromProjectRoot()`). Extract-till-you-drop lengthens private names: that length is information, not noise. (Example: `references/examples.md` § 4.)
  - The "variables" half of Martin's rule (single letters in a short scope) **does not apply here**: the ReviewFlow full-words rule wins, even for short-scoped variables.

#### Functions (chap. 3)

- **Extract-till-you-drop** (the objective "one thing" test): a function does one thing when no meaningful `Extract Method` is possible in its body anymore. Extract as long as you can. End state ≈ 3–5 lines, about one level of indentation. The hard ceiling is the oxlint size limit (functions ≤ 30 lines, files ≤ 200, parameters ≤ 3 — `CLAUDE.md` § Linting); it is a ceiling, not a target. (Before/after: `references/examples.md` § 3.)
- **Big functions hide classes**: if extraction gets stuck on local variables shared across several blocks, a hidden object is emerging → a design pressure worth listening to (`/solid`, SRP), not an obstacle.
- **Stepdown rule**: each line of a function sits at *one* level of abstraction, exactly one notch below the function name. Reading the file top-down should read like an outline. A domain line (`ReviewRequest`) followed by a low-level line (string slicing of a CLI output) drags the reader between altitudes. In review: hunt for vertical abstraction jumps within a single function.
- **Few arguments**: 0–2 ideal, 3 = challenge it (and the oxlint ceiling), 4+ = mandatory parameter object.
- **No flag arguments**: `render(isPublic: true)` → `renderPublic()` + `renderPrivate()`.
- **No hidden side effects**: a function named `checkPassword(user, password)` that also resets the session is a trap.
- **Command-Query Separation**: either the function mutates state, or it returns information. Not both.
- **Errors**: for a violated invariant, throw a typed error (`BusinessRuleViolation`, `src/shared/foundation/`). Expected outcomes are discriminated unions (`{ status: 'success' | 'failed' }`). `null` is the domain's intentional absence (`CLAUDE.md`: `undefined` is banned in domain types) — never an error code smuggled as control flow.

#### Comments (chap. 4)

> "The proper use of comments is to compensate for our failure to express ourself in code." — Martin

- **Project rule, authoritative** (`CLAUDE.md` § Behavior and § Code Quality): technical comments only when vital for understanding; names, files and folders scream intent instead. JSDoc for public APIs is not considered a comment. Everything below refines this rule, nothing overrides it.
- **Acceptable**:
  - A documented workaround (upstream bug link, issue link)
  - A non-obvious invariant that cannot be encoded in the type system
  - A **warning of consequence** ("changing this impacts X", "this test is slow, do not run it ad hoc")
  - **Amplification**: flagging a line that *looks* innocuous but is load-bearing (a `trim()` without which the CLI output parsing breaks)
  - JSDoc on public APIs, kept minimal
- **Forbidden**:
  - Change log (`// 2026-03-12: added X`)
  - Closing comments (`} // end if`)
  - Commented-out dead code (`git log` is the history)
  - Positional comments (`// ============ SECTION ============`)
  - Restating the code in prose (`// fetch the user` above `const user = …`)
  - A TODO without a home: in ReviewFlow a TODO points to a spec slug or a bug issue, or it is deleted before the commit (the project rule — stricter sources say "never commit a TODO"; here the pointer is accepted).

#### Formatting (chap. 5)

- **Variables close to their use**: no grouped declarations at the top of a function.
- **Newspaper metaphor**: top of the file = overview (main exports), bottom = details (private helpers).
- **Top-down readability**: calling functions above the functions they call.
- Formatting itself belongs to oxfmt — never argue what the tool owns.

### 3. Sustainable quality

> "Leave the campground cleaner than you found it." — Boy Scout Rule

- **Boy Scout Rule**: every file you touch should end up slightly cleaner. Renaming a confusing variable adjacent to the diff scope = OK. A structural refactor outside the scope = NO (`scope-discipline.md`).
- **TDD as a quality guardrail**: refactor ONLY with green tests. If the touched area has no tests, write a *characterization test* first.
- **Code smells (Martin, chap. 17)** — refactor checklist:

| Smell | Description | Refactor |
|---|---|---|
| **G5 Duplication** | Same logic 3+ times | Extract a named function |
| **DRY loop shape** | Same traversal *shape* repeated, only the leaf handling changes | Extract the traversal, pass a function for the leaf (or a native combinator `flatMap` / `reduce`). `references/examples.md` § 6 |
| **Unpaired side effects** | acquire/release, `start`/`stop`, a timer without its `clear`, a temp file without its cleanup | Wrap the pair (`try/finally`, a function taking the work as a callback). `references/examples.md` § 5 |
| **G14 Feature Envy** | A method manipulates more attributes of another class than of its own | Move the method |
| **G15 Selector Arguments** | Booleans or enums that pick a behavior | Split into several functions |
| **G20 Function Names Should Say What They Do** | Must read the body to know | Rename |
| **G23 Prefer Polymorphism to If/Else Chains** | Switch on a type | Polymorphism or a mapping object |
| **G28 Encapsulate Conditionals** | `if (a && !b && c.isExpired())` | Extract into `if (shouldPark(reviewRequest))` |
| **G30 One Thing** | "This function does X **and** Y" | Split |
| **G34 One Level of Abstraction** | Mixes orchestration + detail | Extract the detail |
| **G35 Magic Numbers** | `if (count > 7)` | Named constant `MAX_FOLLOWUP_ATTEMPTS` |

### 4. Simplicity

- **Delegated to `/anti-overengineering`**: YAGNI, KISS, no anticipated business need, no pattern before a second real use case demands it.
- **Clean Code side effects**:
  - No "just in case" parameter. A function has only the parameters it needs **now**.
  - No dead code: if a function is no longer called, delete it. `git log` is the history.
  - No speculative abstraction (`AbstractBaseFactoryProvider`) for a single use case.

### 5. Consistency

- **One convention per context**: if a module uses `entitiesById: Record<Id, Entity>`, its neighbour should too. Don't mix `Map<Id, Entity>` in the same bounded context.
- **Project patterns to respect** (`coding-standards.md`, `frontend-coding-standards.md`):
  - Gateway = contract in `entities/` + implementation in `interface-adapters/gateways/`
  - Use case = one intention, implements `UseCase<Input, Output>` (`src/shared/foundation/usecase.base.ts`)
  - Controller = transforms inbound events into use case calls, no business logic
  - Presenter = owns every word and format, produces a view model
  - View = Humble Object (zero logic, render only; `(viewModel) => html` in `src/frontend/`)
  - Composition roots are the only places that instantiate (`src/main/`, `*.composition.ts`, `src/frontend/main/*.main.ts`)
- **Test data**: builders in `src/tests/builders/` (`.claude/rules/test-data-builders.md`). Never hardcoded, never a new factory.
- **Naming patterns (project)**:
  - camelCase files with a layer suffix: `.usecase.ts`, `.gateway.ts`, `.presenter.ts`, `.viewModel.ts`, `.view.ts`, `.controller.ts`, `.builder.ts`, `.stub.ts`, `.guard.ts`, `.schema.ts`, `.valueObject.ts`
  - Gateway implementations: `<domain>.<platform>.<transport?>.gateway.ts` (`threadFetch.gitlab.gateway.ts`); frontend `<subject>.<transport>.gateway.ts`
  - Stubs in `src/tests/stubs/` (frontend: `src/tests/stubs/frontend/`)
  - Imports: `@/` alias + `.js` extension, no relative paths, no barrel `index.ts`

---

## Application workflow — the SUPER GREEN phase (TDD cycle)

**This skill moved forward in the cycle.** It used to be the after-the-fact checklist of the refactor phase; it is now the writing standard of SUPER GREEN itself. Three of its four passes below are the *writing* axis — naming, function size, style consistency — and SUPER GREEN produces them right the first time instead of repairing them one phase later. Needing pass 1 or 2 on code you just wrote is a regression signal, not a win (`/refactoring` § *The three moves that die*).

While writing the SUPER GREEN, and again on the diff before the next RED:

1. **Reread the diff** (not the whole file, just what was written).
2. **Pass 1 — Naming**: does each new identifier reveal its intent?
3. **Pass 2 — Functions**: size, arguments, level of abstraction.
4. **Pass 3 — Smells G5/G14/G15/G23**: duplication, feature envy, flag arguments, switch. This is the one pass that stays a REFINING concern: these smells are *revealed* across cycles, not avoidable while writing. A smell found here is a signal — hand it to `/refactoring`, which names the move it triggers.
5. **Pass 4 — Consistency**: is the style aligned with the neighbouring module?
6. **Rerun the tests**: a refactor without green tests is a future bug, not a refactor.

---

## Self-review checklist

- [ ] **Naming**: zero abbreviation, intention-revealing, distinguishable, no `I` prefix, no `Type` suffix, ubiquitous language
- [ ] **Functions**: extract-till-you-drop (oxlint ceiling 30 lines, 3 parameters), stepdown respected, 0–2 arguments, no boolean flag
- [ ] **Comments**: none, except vital (workaround, non-obvious invariant, warning of consequence) and public-API JSDoc
- [ ] **Format**: declarations near their use, top-down readability
- [ ] **Smells**: no 3+ duplication, no switch on type, no selector argument
- [ ] **Consistency**: project patterns (gateway / use case / presenter / view / composition root) respected
- [ ] **Types**: no `any`, no `as`, no `!`, `null` not `undefined` in domain types (`/typescript`)
- [ ] **Imports**: `@/` alias + `.js` extension, no relative paths, no barrels
- [ ] **Tests**: still green after each pass
- [ ] **Boy scout**: the diff leaves the file at least as clean

---

## How to challenge a pull request or a proposal

Questions to ask the author (or yourself):

| Question | If the answer is… | Action |
|---|---|---|
| "What does this function do?" | contains "and" | Split |
| "Why this name?" | "because it contains X" | Rename to `X` |
| "Why this boolean parameter?" | "it changes what it does" | Split into 2 functions |
| "This comment — what is it for?" | "to explain what the code does" | Delete + rename |
| "Could you delete it?" | "yes but maybe later…" | Delete now |
| "Why 3 levels of abstraction here?" | "in case we extend it" | YAGNI → `/anti-overengineering` |
| "Did you have to reread this line?" | "yes, twice" | Double-take = least-surprise violation → clarify |
| "Can you still extract a method?" | "yes" | The function does more than one thing → extract-till-you-drop |

---

## ReviewFlow-specific heuristics

Recurring smells observed in this codebase, to challenge in refactoring:

- **God use case**: a use case above the oxlint ceiling or with 5+ dependencies → split into sub-use-cases or extract collaborators (`/architecture`).
- **Floating promise**: any async call must be `await`-ed, `return`-ed, or explicitly `void`-ed. A rejected promise nobody awaits disappears without a log line.
- **Business logic in controllers**: the controller transforms only. Any branching on domain state → move it to a use case.
- **Logic in views**: a view (`*.view.ts`, legacy dashboard views) renders a view model; a branch on anything but a presenter-computed discriminant moves to the presenter.
- **Type assertions**: zero `as`, `as unknown as T`, `!`. If needed, the upstream typing is broken — fix it with a Zod guard or narrowing (`/typescript`).
- **Cross-module direct import**: no direct import from another module's `interface-adapters/` or `usecases/`. Cross only through `entities/` contracts; in `src/frontend/`, a module never imports another module.
- **Undefined leakage**: `undefined` is banned in domain types. Use `null` for intentional absence. Catch it at the boundary with Zod.
- **Magic strings for IDs**: prefer branded types (`type SessionId = string & { readonly __brand: 'SessionId' }`) over raw `string`.
- **Platform vocabulary in the domain**: `MergeRequest` / `PullRequest` outside the platform adapters → `ReviewRequest` (`docs/reference/ubiquitous-language.md`).

<!-- ENRICH: add recurring smells observed during reviews. Format: "Short name — symptom — refactor". -->

---

## References

- *Clean Code* — Robert C. Martin (2008), chap. 2 (Naming), 3 (Functions), 4 (Comments), 5 (Formatting), 17 (Smells).
- *Clean Coder* — Robert C. Martin (2011), chapters on TDD discipline and the courage to refactor.
- *Refactoring* (2nd ed.) — Martin Fowler (2018), catalogue of named refactorings.
- *A Philosophy of Software Design* — John Ousterhout (2018), deep modules, complexity as cost of change.
- *The Pragmatic Programmer* — Hunt & Thomas (1999), DRY, software entropy.
- Worked examples: `references/examples.md`.
- Neighbouring skills: `/solid`, `/anti-overengineering`, `/refactoring`, `/typescript`, `/naming-audit`, `/tdd`, `/architecture`.
- Project rules: `.claude/rules/coding-standards.md`, `.claude/rules/scope-discipline.md`, `.claude/rules/anti-hallucination.md`.
