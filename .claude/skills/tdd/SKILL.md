---
name: tdd
argument-hint: "[autonomous] <behavior to implement>"
description: Interactive guide for Detroit School TDD — the core of any work on code (feature, bug fix, debug, refactoring, modification). Drives a RED → SUPER GREEN → REFINING REFACTORING cycle with the Transformation Priority Premise, one test armed at a time from a test list of unordered candidates — each test names the contradiction it creates against the present code, and each green closes on a discovery step. The tools and locations per layer are NOT fixed here: they come from the ReviewFlow test strategy (backend rules, frontend testing strategy, builders). Announces each phase to the TDD pane when the session has it. `autonomous` mode runs a framed behavior to the pull request without questions and ends on a STATUS block. Use whenever code is written or changed.
triggers:
  - "TDD"
  - "test.*driven"
  - "red.?green.?refactor"
  - "super green"
  - "test list"
  - "write.*test"
  - "failing.*test"
  - "detroit"
  - "implement"
  - "add.*feature"
---

# TDD Interactive Guide — Detroit School

**Cycle: 🔴 RED → 🟢 SUPER GREEN → 🔵 REFINING REFACTORING.**

Every agent or skill that touches code leans on this cycle. In an interactive session, follow the validation pauses below; **in an autonomous agent** (skill preloaded), apply the same discipline **without** the human checkpoints — the RED → SUPER GREEN → REFINING rigor stays, only the pause goes.

**Two things never drop**, whatever the mode: tests are armed **one at a time** (§ *Phase 0*), and the **STOP** hands control back on a design choice, a real doubt, a hard-to-reverse action or a critical point of the cycle (§ *STOP*).

**Voice**: Robert (`.claude/skills/robert/SKILL.md`), Implementer facet. The calling agent and its role (`.claude/roles/senior-dev.md`) define the protocol; this skill defines the cycle.

## Approach: Inside-Out (Detroit School)

**Direction**: Entities → Use Cases → Interface Adapters → Views / Controllers. Start from the business core.

**Why inside-out?**
- Tests resist refactoring (they assert state, not interactions).
- The domain is stable; the UI changes often.
- Fewer mocks, less maintenance.
- Aligned with Clean Architecture (the domain is at the center).

The opposite — Outside-In (London School) — starts from the UI, asserts interactions (mocks everywhere), and produces tests coupled to the implementation.

## Detroit School Philosophy

**State-based**: assert the observable result, not the internal interactions.

| Principle | Meaning |
|-----------|---------|
| **Test state** | Verify the final result, not how we got there |
| **Inside-Out** | Start from the domain, work outward |
| **Minimal doubles** | Only for external I/O (gateways, platform CLI, file system, HTTP, WebSocket, clock, Claude invocation) |
| **Robust tests** | Resistant to internal refactoring |

Replace: gateways (platform CLI, HTTP, file system, storage), external services, the clock. Never: internal business logic, or collaborations between domain objects.

```typescript
// Detroit: assert the final state
it('enqueues a review job', () => {
  const queue = new ReviewQueue();
  queue.enqueue(new ReviewJobBuilder().withMergeRequestNumber(42).build());

  expect(queue.pending).toHaveLength(1);
});

// London: assert an interaction (avoid in this project)
it('calls dispatcher.notify', () => {
  const dispatcher = mock<JobDispatcher>();
  queue.enqueue(job);
  expect(dispatcher.notify).toHaveBeenCalled();
});
```

> Sociable testability IS an architecture measure: if a test requires mocking an internal collaborator, the coupling is speaking — fix the structure, not the test.

## TDD Manifesto

| Principle | Meaning |
|-----------|---------|
| **Baby steps** | Small steps, fast feedback |
| **Continuous refactoring** | Improve now, not "later" |
| **Evolutionary design** | Build what is necessary and sufficient |
| **Executable documentation** | Tests ARE the living documentation |
| **Minimalist code** | Simple and working > over-dimensioned |

## Test strategy — loaded from the ReviewFlow rules (do NOT invent)

The **tool per layer**, the **doubles** (stub class vs builder), the **locations** and the **commands** are authoritative in the project rules. Load the one matching the file under test **before the RED phase**; never guess:

| Code under test | Authoritative strategy (layers, doubles, locations) |
|-----------------|------------------------------------------------------|
| Backend — `src/modules/<context>/`, `src/shared/`, `src/main/`, … | `CLAUDE.md` § Testing + `.claude/rules/coding-standards.md` § Testing |
| Frontend — `src/frontend/**` | `.claude/rules/frontend-testing-strategy.md` (coverage matrix by layer, slice tests, stubs in `src/tests/stubs/frontend/`) + `src/frontend/CLAUDE.md` |
| Test data, everywhere | `.claude/rules/test-data-builders.md` — **builders** in `src/tests/builders/`, never a new factory |
| Acceptance (outer loop of a spec) | backend `src/tests/acceptance/<spec>-<slug>.acceptance.test.ts`, frontend `src/tests/acceptance/frontend/` — one `describe` per spec Rule, one `it` per Scenario |

Unit tests live in `src/tests/units/` mirroring the source (`src/modules/tracking/usecases/…` → `src/tests/units/modules/tracking/usecases/…`). When the module's existing tests sit in an older location, put the new test next to its neighbours rather than inventing a third one.

The RED phase follows this matrix. Any deviation — mocking an internal collaborator, a factory where builders are required, `vi.fn()` for a gateway, MSW anywhere — is a bug, not a choice.

### Commands (from `package.json`)

| Need | Command |
|------|---------|
| One run (CI mode) | `yarn test:ci` |
| One file | `yarn test:ci <path>` |
| Coverage (80% thresholds, also on `src/frontend/**`) | `yarn coverage` |
| Before signing off | `yarn verify` (typecheck server + frontend, lint, format check, `test:ci`) |

Never `yarn test` in an agent: it starts Vitest in watch mode and never returns.

**Backend example** (Detroit sociable, builder + stub class, zero `vi.fn()`):

```typescript
it('returns no follow-up when the review request has no open thread', async () => {
  const tracking = new StubReviewRequestTrackingGateway([new TrackedMrBuilder().withNoOpenThread().build()]);
  const checkFollowupNeeded = new CheckFollowupNeededUseCase(tracking);

  expect(await checkFollowupNeeded.execute({ mergeRequestNumber: 42 })).toEqual({ isNeeded: false });
});
```

Illustrative names: read the real contract and builders of the module before writing.

## Minimal test principle

> "The simplest thing that could possibly work." — Kent Beck
> "As the tests get more specific, the code gets more generic." — Robert C. Martin

1. **One behavior per test.**
2. **From naive to complete**: nominal case first, edge cases after.
3. **No anticipation**: one cycle at a time.

**Why it matters more with an agent than with a human.** Minimalism is no longer justified by YAGNI alone: **every extra generated line stays in the context and pollutes the next cycles.** It is reread every turn, it fills the window, and it becomes the model for what gets written next. A human who over-implements loses time; an agent who over-implements degrades everything it writes afterwards. The red test says **where to stop**: what the test demands, nothing more. An enum that will one day hold three values holds one while a single test asks for it.

```
Cycle 1: "creates a review job"            (nominal)
Cycle 2: "has a priority"                  (property)
Cycle 3: "rejects a merge request number below 1"   (validation)
Cycle 4: "rejects an unknown platform"     (validation)
```

**This sequence reads in hindsight.** It is what four cycles produced, not what was written down before the first red: at cycle 1 nobody knew the priority would exist.

## Phase 0 — The test list, and arming a single test

### Plug in the pane — before the test list

1. Look for `mcp__tdd-pane__tdd_phase` among the session's tools, deferred tools included.
2. If the tool is deferred, load its schema with `ToolSearch` and `select:mcp__tdd-pane__tdd_phase`.
3. If the tool appears nowhere, work without the pane. Nothing else changes.
4. Otherwise, announce each phase of the cycle to the pane (§ *TDD pane*).

A **deferred** tool is not an **absent** tool: its name is listed, only its schema waits to be loaded. Confusing the two runs a whole cycle without the pane receiving a single phase — and the person only notices by looking at an empty pane. So the plugging happens here, before the first red, not in the pane section reached at the end of the reading.

**Before the first line of production code**, write Kent Beck's *test list*: the inventory of behaviors we know we want. **Names only, unordered, without commitment.** It is a brain dump, not a plan.

What is **not** written in Phase 0: the TPP transformation, the contradiction, the order. These three are filled only for **the test being armed right now**, and they are honest only at that moment: a contradiction is named against the code as it is *now*, not as imagined four cycles ahead. A list whose four lines already carry their TPP is a design unrolled in advance — every cycle will then look impeccable (contradiction named, TPP declared, honest refining) while nothing is discovered. Same trap as the acceptance test that imports a module that does not exist yet (§ *RED*), moved into the list.

### Arming a test — the gesture, every cycle

1. **Pick a candidate** from the list, or the test the previous cycle revealed.
2. **Name its contradiction** against the present code. Unnameable → it is not armed: look for the intermediate step (§ *RED*).
3. **Predict its TPP** — a prediction, which SUPER GREEN will confirm or contradict.
4. **RED → SUPER GREEN → REFINING.** If the pane is plugged in, announce each phase before its block.

One armed test at a time. The next one does not exist yet.

### Discovery — mandatory after each green

Before arming the next test, say what the cycle just taught **about the list**:

- a candidate **added** — the code written opened a case nobody saw;
- a candidate **struck** — the green already covers it, its contradiction became unnameable;
- a candidate **moved up** — it must come before the others for the next step to stay small.

`∅ list unchanged` is a valid and frequent outcome. This step is the only difference between **discovering** a design and **filling in** a form; skipping it brings the list back to big design up front, however careful the cycles are.

```
─── Test List (candidates, unordered) ─────────────────────────
 ✅ no review request assigned
 ✅ the review request assigned to the reviewer
▶🔴 keep the order the platform gives
   TPP           ▸ scalar → collection (5)
   contradicts   ▸ a single review request was enough for test 2
 ○  ignore a review request already merged
 ○  empty platform response            (added at cycle 3)
───────────────────────────────────────────────────────────────
```

Only one line carries `▶` with its TPP and contradiction: the armed one. The others stay bare names.

**Where it lives**: at the top of the conversation, redisplayed at milestones (§ *Display format*). **Never in the feature plan** — a plan that carries the list freezes it before the first red.

---

## Transformation Priority Premise (Robert C. Martin)

Guides the step from RED to SUPER GREEN: code transformations have a priority order. **Always pick the highest (the simplest).**

| Priority | Transformation | Example |
|----------|---------------|---------|
| 1 | `{} → nil` | `return null` |
| 2 | `nil → constant` | `return []` |
| 3 | `constant → variable` | `return reviews` |
| 4 | `unconditional → conditional` | `if (threads.length === 0) return false` |
| 5 | `scalar → collection` | `ReviewRequest → ReviewRequest[]` |
| 6 | `statement → iteration` | `reviews.map(toSummary)` |
| 7 | `value → mutated value` | `reviews.reduce(accumulate)` |

Most useful on algorithmic logic (parsers, calculations, validations); less on plain orchestration (call a gateway, return its result). **Declare the transformation, do not count lines.** At each SUPER GREEN, **name** the transformation applied. If the code written matches no line of the table, or jumps from level 2 to level 6, it shows immediately — to you, then in review. The TPP of the armed test is the prediction; SUPER GREEN confirms or contradicts it, and the gap is information.

**Warning signal**: if SUPER GREEN needs more than 3–5 lines, transformations are being skipped → add a simpler intermediate test.

```
// "returns an empty list when no label"      → SUPER GREEN via {} → constant:      return [];
// "returns the formatted label for one item" → SUPER GREEN via constant → variable: return [formatLabel(labels[0])];
// "returns the formatted labels for many"    → SUPER GREEN via scalar → collection: return labels.map(formatLabel);
```

Jumping straight to `map()` works — but the design would have been **guessed** instead of **discovered**.

## Workflow — RED → SUPER GREEN → REFINING

Three phases per cycle. Interactive: **pause + user validation** between each, on the proposed code. Autonomous agent: chain them without pause, but never skip a step.

### 🔴 RED — a test that fails, and that contradicts

1. **Arm** a candidate of the test list (§ *Arming a test*): the one the previous cycle revealed, or the one whose contradiction is the simplest to name against the present code.
2. **Name the contradiction before writing the test**: which hard-coded constant it makes false, which branch it forces, which assumption of the previous cycle it breaks.
   **Unnameable contradiction → do not write the test.** It is redundant (it would already pass), or it skips transformations. Either way, look for the intermediate step.
3. Write the smallest possible test, at the location the strategy above prescribes. Interactive: propose it, wait for validation, then write it.
4. Run the runner (`yarn test:ci <path>`) → confirm the failure **for the right reason**: the message matches the targeted behavior, not a broken import. The contradiction named in 2 must be *visible in the failure message*.

> **A `Cannot find module` is not the right reason — except in the cycle that writes that module.** An inside-out cycle creates its module in the SUPER GREEN that follows, so its import red is legitimate and lasts **one** cycle. An **acceptance test** is written before *all* the cycles; if it imports a module nothing has written yet, it has fixed the path, the exports and the signatures, and the cycles meant to make them emerge only fill holes. Each cycle can then be impeccable — contradiction named, TPP declared, honest refining — while nothing is discovered. That is big design up front wearing a RED.
>
> **Rule: an acceptance test imports only what already exists.** It enters through the surface the application exposes when it is written — an HTTP route, a webhook controller, a CLI command, an MCP tool, a mounted page, a published use case. The internal split behind it is precisely what the cycles must find; naming it in the acceptance test answers before the question is asked.
>
> The signal is mechanical and reads in the first run: an acceptance whose red is a `Cannot find module` rather than a failing assertion names code that does not exist.
>
> **ReviewFlow wins where it already decided**: the `feature-implementer` agent writes the spec's acceptance test first, against the use case and stub gateways the plan names (`docs/plans/<slug>.plan.md`). There the plan has already done the design work in the open; the rule above applies to everything the plan did not name.

### 🟢 SUPER GREEN — minimal behavior, finished writing

Two independent axes; mixing them up is the classic mistake.

**Behavior axis — minimal.** The highest TPP transformation, named (§ TPP). Hard-coded values accepted: `return []` is not dirty code, it is the behavior the test demands.

**Writing axis — finished the first time.** A name that screams intent, a function of the right size, a file in the right place for its layer and the project rules (camelCase with layer suffix, `@/` alias + `.js`, no `as`, `null` not `undefined`). `/clean-code` (`.claude/skills/clean-code/SKILL.md`) applies **here**, while writing — not after the fact.

> **SUPER GREEN is about the writing of the code the test demands, never about its scope.** "Clean" does not mean "complete". Pulling out the interface, the builder method or the three-value enum the test does not ask for is exactly what the red forbids — and an agent is naturally drawn to it, because *clean* looks like *complete* in its training. An enum that will one day hold three values holds one, and that single value is correctly named, in the right file.

Run the runner → green.

### 🔵 REFINING REFACTORING — what the cycle just revealed

**Tidying** refactoring is gone: SUPER GREEN absorbed it. What remains is **revealing** refactoring, triggered by an observable signal, never by an impression.

The catalogue of moves and their signals lives in **`/refactoring`** (`.claude/skills/refactoring/SKILL.md`, preloaded by the agents that write code) — not repeated here. In short: real duplication at its third occurrence (rule of three), a business concept emerging, a responsibility the new behavior displaced (`/solid`), a coupling denounced by the next test.

> **"No refining required this cycle" is a valid outcome, and often the right one.** Never invent a move to avoid an empty phase: premature abstraction costs more than the duplication it claims to avoid.

An `Extract Method`, a `Rename` or a `Move File` on code written **in this cycle** is not a win: it is a SUPER GREEN regression (`/refactoring` § *The three moves that die*). Note it, do not celebrate it.

Runner after each move → still green.

## Display format

Four registers, each with its moment. The table situates, the phase line informs, Robert warns, the STOP arbitrates (§ *STOP*).

```
─── Test List (candidates, unordered) ─────────────────────────
 ✅ no review request assigned
 ✅ the review request assigned to the reviewer
▶🔴 keep the order the platform gives
   TPP           ▸ scalar → collection (5)
   contradicts   ▸ a single review request was enough for test 2
 ○  ignore a review request already merged
───────────────────────────────────────────────────────────────

🔴 RED  cycle 3 · scalar → collection (5)
   contradicts ▸ a single review request was enough for test 2
   ✗ Expected 2 items, received 1        ← right reason

🟢 SUPER GREEN  cycle 3 · scalar → collection
   behavior ▸ return reviewRequests.map(toPendingReview)
   writing  ▸ toPendingReview · use case, right folder
   Robert — "I am not pulling out the sorting interface you see coming."

🔵 REFINING  cycle 3
   ∅ no refining required — nothing revealed

🧭 DISCOVERY  cycle 3
   + empty platform response   — the map over an empty array was never pinned
   armed next ▸ empty platform response
```

**The table at milestones only**: at the first cycle, and each time discovery changes the list (candidate added, struck, moved up). Not at every phase — a table redisplayed ten times stops being read.

**Position counts in cycles, not `n/total`.** A `3/4` announces a total nobody knows: the list lives, and the denominator would move at every discovery.

**One line per phase, always the same grammar**: `phase · cycle · transformation`, then the indented facts. RED shows the failure and why it is the right reason. SUPER GREEN visibly separates its two axes — `behavior` and `writing`. REFINING names its move, or shows `∅` without apologizing. DISCOVERY says what the cycle taught the list, then **what is armed next** — there, and nowhere before, the next test is chosen.

**Robert speaks when he has something** — a contradiction that is not obvious, a trap avoided, a refusal to anticipate. One sentence, never two, never a rephrasing of the line above. **His silence is the default state**: that is what makes him readable when he speaks.

### TDD pane, when the session has it

The pane doubles the conversation display, it does not replace it: without it, this skill is identical. It is a visibility layer only (`.claude/rules/claude-mods.md`); the discipline is enforced by this skill, `pre-commit-gate.sh` and the coverage thresholds.

1. If `mcp__tdd-pane__tdd_phase` does not appear in the session, even deferred, skip these steps.
2. At each phase change, call `mcp__tdd-pane__tdd_phase` with the phase entered.
3. Give `phase` among `RED`, `SUPER GREEN`, `REFINING`, `DISCOVERY`, `IDLE` — the values the mod accepts.
4. Pass `cycle`, `test`, `tpp` and `contradiction` of the armed test.
5. When the test list changes, pass the whole list in `testList`.
6. Give each candidate a state: `done`, `armed`, `candidate` or `struck`.
7. When the last cycle closes, call `mcp__tdd-pane__tdd_phase` with `IDLE`.
8. If the tool refuses the call, fix the input once, then go on without it.
9. Always display each phase block in the conversation.

## STOP — the arbitration stop

A cycle runs on its own. **Except on four signals, where it stops and hands control back**: the moments where going on means deciding in the human's place, and a choice taken in passing during a SUPER GREEN is never reread.

**The four triggers** — at the slightest doubt about membership, stop:

1. **A design or architecture choice that commits.** Where a business rule lives, entity or value object, a new gateway contract, the shape of a contract, a pattern absent from the codebase, a new bounded context or a moved boundary. Criterion: *could the next reader reasonably expect a different one?* Yes → stop.
2. **Real doubt.** Two defensible readings of the spec, a contradiction spec ↔ existing code, two project rules contradicting each other, a DSL scenario with an ambiguous assertion.
3. **A risky or hard-to-reverse action.** Touching shared or legacy code, changing a public contract (HTTP route, webhook payload, MCP tool, CLI command, export), renaming or deleting in bulk, migrating persisted data, adding a dependency, changing a behavior other modules depend on.
4. **A critical point of the cycle itself.** The acceptance test would pass only by weakening an assertion; the test requires mocking an internal collaborator (the architecture is speaking, not the test); a contradiction stays unnameable even after looking for the intermediate step; no runner; three failed repair attempts.

**The format, readable at a glance.** A stop that arrives as a dense block is not an arbitration: four registers aligned with spaces on long packed lines force a reread to find the option — exactly the time a STOP is meant to save. It breathes.

```markdown
🛑 **STOP — the review SLA window**

Domain rule, or gateway filter?

**Fact**

The armed test forces the branch.
`ReviewSla` already exists — `src/modules/tracking/entities/tracking/reviewSla.ts:12`.

**Stake**

If it is the gateway, the rule becomes invisible to the domain, and untestable without I/O.

**Options**

- **A)** a method on `ReviewSla`
- **B)** a check in the use case
- **C)** a filter in the gateway

**I would take A** — the rule is a property of the SLA, not of how it is read.
```

The four registers and their order do not change: the **fact** (with its `file:line`), **what changes** depending on the answer, two or three one-line **options**, the **recommendation** with its reason. A title alone, the question alone, a blank line between registers, options as a list, no space-aligned columns.

Each register fits in one or two lines. But **short does not mean dense**: density, not length, makes an arbitration unreadable. Then wait.

**What the STOP is not**: a pause on routine (a variable name, a `∅ refining`, a choice any reader would make the same way) — stopping everywhere means stopping nowhere. Nor a choice already made and announced: the code is **not** written before the answer. Nor a questionnaire — a STOP carries **one** decision.

**In an autonomous agent**, the code validation checkpoints drop (§ *Checkpoints*); **the STOP does not.** It goes up as is to the orchestrator or the human, and the cycle stops there. The `feature-implementer` agent's pause points (entity design, gateway contract, error strategy, new dependency) are this STOP.

## Special case: debug / bug fix

1. **Understand**: expected vs actual.
2. **RED**: a test that **reproduces** the bug (it must fail for the right reason).
3. **SUPER GREEN**: fix to pass — minimal in behavior, finished in writing.
4. **REFINING**: only if the fix revealed something. Often `∅`.

The test becomes a protective regression test. (It is Phase 5 of the `debug` agent.)

## Running tests (autonomous)

**Tests run on their own, without asking permission** — a reflex at each RED / SUPER GREEN / REFINING, not a checkpoint. The run is never the validation point; human validation (interactive) is on the **proposed code**.

## Checkpoints (interactive only)

Never the next phase without: explicit validation of the proposed code + tests run with the expected result. In an autonomous agent these pauses drop, the discipline stays.

## Specs and tickets: no predetermined code

TDD relies on progressive design discovery. A spec in `docs/specs/` describes the WHAT (Rules + Scenarios), never the HOW:

| Forbidden in a spec | Why |
|---------------------|-----|
| Test names | The test emerges from the need, not the other way around |
| File names | The architecture reveals itself through iteration |
| Method signatures | Design comes from the simplest code |
| Installation commands | Dependencies come when needed |

## `autonomous` mode

`/tdd autonomous <brief>`, launched by an orchestrator, in a background session with nobody to answer. Without the `autonomous` argument, this section does not apply. The cycle is the same as in interactive mode; only the pauses change.

The brief comes from the framing: a behavior, its DSL scenarios (usually a spec in `docs/specs/`), its out-of-scope. The framing already settled the product choices. A choice it did not settle is not the session's to take.

### Ground rules

1. Ask no question.
2. If the skill names a default, take it. Otherwise, take the most conservative option.
3. Write every decision on one line — question, options, choice, reason — in the `## Decisions` section of the report (`docs/reports/<slug>.report.md` when a spec exists, otherwise the pull request description).
4. Stay in your branch and worktree. Never push to `master`, never merge, never force-push, never rebase a pushed branch, never `git commit --no-verify`.
5. Do not edit `docs/feature-tracker.md` unless the brief says the session owns it.

### Pause by pause

| Interactive pause | What autonomous mode does |
|---|---|
| Validation of the proposed code | Drops. Run the tests at each phase, as in interactive mode. |
| Test list to validate | Write it in the decisions. Arm the first test. |
| STOP — design choice | If one option keeps contracts and dependencies unchanged, take it. Otherwise end `NEEDS_HUMAN`. |
| STOP — doubt about the expected behavior | Reread the brief. If it does not settle it, end `NEEDS_HUMAN`, note "silent brief: <question>". |
| STOP — hard-to-reverse action | Do not do it. End `NEEDS_HUMAN`, note "human gate: <action>". |
| An access, secret or credential is missing | Work around nothing. End `NEEDS_HUMAN`, note "human gate: <access>". |
| The code the behavior needs is missing on the base branch | Code nothing. End `NEEDS_HUMAN`, note "missing prerequisite: <what>". |
| The behavior already exists on the base branch | Prove it with a test that passes, end `ALREADY_FIXED`. |

### Before and during the pull request

1. `git fetch origin` and merge the base branch (default `master`). A conflict you cannot resolve without a product decision → push nothing, end `NEEDS_HUMAN`, note "conflict with base: <reason>".
2. Run `/auto-review` on the branch diff. Fix each blocking finding and warning inside the TDD cycle. Stop after two passes; name what remains in the pull request description.
3. If a test was never seen red then green, push nothing. End `NEEDS_HUMAN`, note "test never seen red: <test>".
4. `yarn verify` green, conventional commit(s), push the branch.
5. `gh pr create --base <base>` — ready for review, not a draft. On failure, end `FAILED` and name the step.
6. If the pull request is open, end `PR_READY`.

### STATUS block

Your last message is the STATUS block, alone:

```
STATUS: PR_READY | NEEDS_HUMAN | ALREADY_FIXED | FAILED
PR: <url or ->
DECISIONS: <number of decision lines>
NOTE: <one line for the maintainer>
```

If the session ends without a pull request, push nothing.

## Anti-patterns to block

- Production code without a red test first (even for a one-line fix).
- Several behaviors in one test.
- Implementing more than needed in SUPER GREEN — including under the cover of "clean code".
- Writing a test without being able to name the contradiction it creates.
- Filling the TPP or the contradiction of tests **not armed yet**: they are named against the present code, one at a time.
- Arming the next test without the discovery step — a list unrolled without revision is disguised big design up front.
- An ordered, frozen test list, or one written in the feature plan.
- An acceptance test that imports a module not written yet and not named by the plan: it freezes the internal split and the signatures before the first cycle (red in `Cannot find module` instead of an assertion).
- A SUPER GREEN without naming the TPP transformation.
- Leaving badly named or misplaced code "for the refactor after".
- Inventing a refining so the phase is not empty.
- Settling a committing design or architecture choice, or touching risky code, without a STOP — and without waiting for the answer.
- Stopping on routine: a STOP everywhere stops nowhere.
- Refactoring without green tests.
- Mocking internal business logic, or a gateway with `vi.fn()` instead of a stub class of the contract.
- A factory where builders are required (`test-data-builders.md`).
- Inventing a test convention instead of loading the ReviewFlow strategy.
- An interaction assertion (`toHaveBeenCalledWith`) on internal logic.
- Taking the pane tool for absent because it is deferred: it is loaded, not skipped.
- Changing phase without announcing it to the pane when the session has it.

## End of cycle

```
📊 Cycle 3 done — TPP: scalar → collection (5) · refining: ∅
   list  ▸ +1 candidate (empty platform response)
   armed ▸ empty platform response
```

A cycle does not end on the green: it ends on the **discovery** and on the test armed next. If the list changed, redisplay it here — it is a milestone.
