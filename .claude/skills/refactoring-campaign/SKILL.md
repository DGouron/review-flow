---
name: refactoring-campaign
argument-hint: "[autonomous] <refactoring goal | module path>"
description: Run a refactoring CAMPAIGN to the end through an agent loop that stops by itself — the scale of a goal (a module, a debt), not the scale of a TDD cycle (for the gesture itself, see the `refactoring` skill). Takes a goal; first sets an acceptance net (writes it when missing, and when the code cannot be tested cleanly, switches to make-it-testable-first), frames a measurable goal, plans the strategy (in place, Strangler Fig, Mikado, seams), then loops — the `refactoring-craftsman` agent handles one small step in Detroit TDD in a fresh context and self-reviews, the gate is re-evaluated — until the exit criteria hold, then emits ONE digest report. Use for architecture migration, library or pattern replacement, module split, dismantling a god object, or paying a framed technical debt. Holds the Mikado and Strangler Fig workflows. A refactoring already specified in `docs/specs/` goes to `refactor-feature`. `autonomous` mode runs without questions and ends on a STATUS block.
triggers:
  - "refactoring campaign"
  - "technical debt"
  - "migration.*architecture"
  - "replace.*library"
  - "split.*module"
  - "god (object|class|use ?case)"
  - "strangler"
  - "mikado"
---

# Refactoring Campaign — a TDD loop that stops by itself

**The scale is the goal, not the cycle.** For *which gesture* to apply and *how* to do it without breaking green — `Extract Class`, `Move Method`, `Inline` — the `refactoring` skill is authoritative; this skill invokes it, it does not repeat it.

Takes a **goal** and runs the refactoring to the end as a loop that stops by itself: set the acceptance net → frame the goal → plan → loop (small step → TDD → audit) → goal reached? → **digest report**. The report is the deliverable, not a commentary of the journey.

**Voice**: Robert (`.claude/skills/robert/SKILL.md`), Refactorer facet.

## Boundary with the neighbouring skills

| Entry | Skill |
|---|---|
| One named move on one signal | `refactoring` |
| **A goal without a spec** — "clean `src/modules/tracking` until no use case exceeds 30 lines", "replace this library", "dismantle this god class" | **this skill** |
| A refactoring specified in `docs/specs/<n>-<slug>.md` (Rules + Scenarios) — contract tests, `feature-planner` batches, `feature-implementer` | `refactor-feature` |

A goal that turns out to change behavior is not a refactoring: stop and route it to `/product-manager` for a spec.

## Orchestration architecture

This skill **orchestrates**, it does not code. The work is done by a dedicated agent, in a **fresh context at each iteration** (the context does not drift: each step restarts from the backlog and the last diff, not from the whole history).

```
Skill /refactoring-campaign      → framing, backlog, exit gate, report
  └─ Agent refactoring-craftsman → one step in Detroit TDD + self-review (own context)
        └─ preloaded skills: robert (persona), tdd, refactoring (the gestures), clean-code, solid
```

## Composed skills

Do not rewrite their content — invoke them.

| Step | Skill / Agent |
|---|---|
| Executing a step (TDD + self-review) | **agent `refactoring-craftsman`** (`.claude/agents/refactoring-craftsman.md`) |
| **Which gesture, and how to do it safely** | **`/refactoring`** (preloaded in the agent) |
| Writing quality (naming, functions, smells) | `/clean-code` (preloaded in the agent) |
| Placing responsibilities (SRP/OCP/DIP) | `/solid` (preloaded in the agent) |
| Blind naming check after a rename | `/naming-audit` |
| Do the tests catch a change? (optional, on the module touched) | `/mutation-testing` |
| Independent review of the diff at each milestone | `/auto-review`, or the `reviewer` agent on a large milestone |
| Mikado graph and Strangler migration, step by step | `references/mikado-strangler.md` |

TDD is **Detroit / sociable** (`/tdd`): only I/O is replaced, by stub classes of the gateway contracts; test data from builders.

### The project rules win — IMPERATIVE

The refactoring obeys the ReviewFlow rules **first**, before any generic convention:

- `CLAUDE.md`, `.claude/rules/*.md` (`coding-standards.md`, `scope-discipline.md`, `test-data-builders.md`, …) are binding;
- in `src/frontend/`, also `src/frontend/CLAUDE.md`, `frontend-coding-standards.md`, `frontend-testing-strategy.md` and the master plan `docs/plans/244-frontend-clean-architecture-migration.plan.md`;
- project skills (`/architecture`, `/frontend-architecture`, `/ddd`) are used **before** the generic ones.

**Priority on conflict**: `.claude/rules` > `CLAUDE.md` (root, then nested) > project skills > generic craft skills. The `refactoring-craftsman` agent loads this context in step 0 of each iteration.

## Inputs

```
/refactoring-campaign <goal>
/refactoring-campaign "split the god use case reconcileWithPlatform"
/refactoring-campaign src/modules/tracking "no use case above 30 lines, zero `as` in the module"
```

- **`<goal>`** — a goal in plain words, a module path, or a bug issue whose fix needs the refactoring first. Never invent a scope the goal does not set.

Missing input or ambiguous goal → ask **once**, then move on.

**`autonomous` mode** — `/refactoring-campaign autonomous <brief>`, launched by an orchestrator with nobody to answer. Its pauses and delivery follow § *Autonomous mode*. Without the `autonomous` argument, the skill keeps all its pauses and opens no pull request.

---

## Phase 0 — The acceptance net first, then frame the goal

**Nothing moves until the behavior is pinned.** A refactoring is a structure change at constant behavior: without a green net that defines "constant", we are not refactoring, we are betting. So, in this order:

### 0.a — Set the acceptance net (BEFORE everything else)

1. Check whether tests already pin the **observable behavior** of the targeted area (acceptance at the boundary + characterization of the internal seams).
2. **If they are missing → write them now**, before finishing the framing. Acceptance at the behavioral boundary (the route, the webhook controller, the CLI command, the MCP tool, the use case as seen from outside — in `src/tests/acceptance/`), characterization tests (Feathers) for the internal seams about to be touched. These tests become the **definition of "behavior preserved"** and feed the exit criteria.
3. Green net mandatory before touching production code. No net → no refactoring.

### 0.b — If the code does not allow a CLEAN net → adapt the strategy (do not force)

If writing a clean acceptance test already requires unwrapping the coupling — hard-wired dependencies, I/O not injected, module-level singletons, side effects at import, nothing observable without mocking the inside — **do not write an ugly, fragile test to tick the box**. Untestability IS a design result: it **drives the choice of technique** (Phase 1.3).

- Switch to **make-it-testable-first**: make the area testable first, migrate afterwards.
- Tools: **Mikado** (try the target seam, note what is missing, `git checkout .`, implement the leaf prerequisites first) or **seams** (Feathers: sprout / wrap method, extract-and-override, constructor injection of a gateway contract) to open a safe test point without changing the behavior.
- These "make testable" steps go **at the head of the backlog** (Phase 1.4), each covered by the smallest possible test.
- Record the choice: why the direct net was impossible, which technique was adopted, which seam was opened.

### 0.c — Frame the goal (the gate needs teeth)

A loop without a measurable end never ends. Write:

- **Destination** — one sentence: the final state ("`reconcileWithPlatform` = 3 focused use cases, none above 30 lines, no more flag argument").
- **Exit criteria** — an objectively true/false checklist, **always including "acceptance net green"**. E.g. "no function > 30 lines in `X`" (oxlint reports it), "zero `as` / `!` in the module", "old adapter deleted, no reference left (`rg` count 0)", "acceptance + seam characterization green".
- **Out of scope** — what the loop will NOT touch (anti-drift guard).

Store this, the net, the strategy, the backlog and one log line per iteration in the tracking file **`docs/refactor/<slug>.md`** — committed with the code as living documentation, the ReviewFlow convention `refactor-feature` also uses. A Mikado graph or a Strangler migration plan keeps its own file (`docs/mikado/`, `docs/strangler/`, see `references/mikado-strangler.md`).

---

## Phase 1 — Establish the plan

1. **Map the blast radius** — the targeted code, its callers, its tests. Delegate the sweep to an `Explore` agent when it covers many files; keep only the conclusion. For a module heavy with business rules, list the rules the refactoring **must preserve** (from the specs in `docs/specs/`, the tests, `docs/reference/ubiquitous-language.md`) — they become invariants of the net and feed the exit criteria.
2. **The net is already set** (Phase 0.a): here it is **extended** to the extra seams found while mapping. Still no refactoring on an uncovered area. Other pockets that cannot be cleanly tested → apply 0.b there too.
3. **Choose the strategy — testability (0.b) decides first**:
   - **The area tests cleanly as it is** → **in place** (default): small internal steps, the tree stays green throughout.
   - **The clean net required opening seams** (0.b triggered) → **make-it-testable-first**: Mikado and/or seams at the head of the backlog, then migration.
   - **Replace a library or a pattern, or rewrite a module while staying shippable** → **Strangler Fig**: build the replacement alongside, migrate the call points one by one, delete the old one when nothing references it.
   - **Tangled dependency graph** → **Mikado**: try the goal, note what breaks, revert immediately (`git checkout .`), recurse on the prerequisites, implement the leaves first.
   - Step-by-step workflows and tracking files of both: `references/mikado-strangler.md`.
   - Not obvious → state the trade-off and decide, without blocking (interactive: ask the user).
4. **Break it into a backlog** of small, independently graspable steps, each ≤ ~30 min and leaving the tree green. Order: prerequisites / unblocking → riskiest core → mechanical cleanup last. Write the backlog as a checklist in the tracking file.

---

## Phase 2 — The loop

Run until the gate passes. **Each iteration = one launch of the `refactoring-craftsman` agent on ONE step.** The skill (main thread) holds the backlog and the gate; the agent restarts from a clean context each time.

```
loop:
  1. PICK   — next unchecked step by priority.
             empty backlog AND gate open?  → re-plan (Phase 1.4).
             empty backlog AND gate closed → "no more steps" sentinel, go to Phase 3.
  2. SPAWN  — launch refactoring-craftsman (Agent tool, subagent_type: refactoring-craftsman) with:
             the framed goal + criteria, THIS step, the tracking file path.
             The agent loads CLAUDE.md + .claude/rules + the project skills itself in step 0.
  3. READ   — read its structured output block (STEP / STATUS / TESTS / DIFF / SELF-REVIEW / NEW-PREREQS / GOAL-IMPACT).
             STATUS blocked or reverted → record the blocker, do not insist (see guardrails).
  4. TRACK  — check the step, one log line in the tracking file, inject NEW-PREREQS into the backlog.
  5. COMMIT — if the step is green and clean: commit on the local branch (`refactor(<scope>): <meaning>`),
             only if the user wants commits. In autonomous mode, always.
  6. GATE   — re-evaluate the exit criteria. All true? → Phase 3. Otherwise → loop.
```

### Independent audit (fresh eyes, at each milestone)

The author is a biased reviewer. The agent already self-reviews (Robert), but at each **milestone** (several small steps grouped, not necessarily each turn):

- `/auto-review` on the working diff.
- `/naming-audit` on the symbols renamed or introduced — blind test: does the name alone reveal the intent?
- Large or risky milestone → launch the **`reviewer` agent** on the diff, clean context, then fold its findings into the backlog.

Only the findings that block an **exit criterion** are mandatory; the rest are boy-scout follow-ups, no scope creep in the loop (`.claude/rules/scope-discipline.md`).

---

## Phase 3 — Digest report (end of loop)

Emit **one** report, shown inline and appended to the tracking file. Terse, scannable, zero narration of the journey. Template:

```markdown
# Refactoring done — <destination, one line>

**Strategy**: <in place | make-it-testable-first | strangler | mikado>  ·  **Steps**: <n>

## Exit criteria
- [x] <criterion> — <one-line proof>
- [x] ...

## What changed
- <area> — <before → after, one line each>   (3–6 bullets max)

## Metrics
| | Before | After |
|---|---|---|
| longest function / use case | | |
| `as` / `!` in the module | | |
| tests covering the seam | | |

## Follow-ups (out of scope, not done)
- <boy-scout item>  ·  <deferred: a spec via /product-manager, or a bug issue>

## Verify
`yarn verify`
```

Report rules: numbers rather than adjectives; every "done" backed by a proof (a test, a grep count, a deleted file); list what was deliberately left aside. An unreachable criterion → say it plainly with the reason, without wrapping.

---

## Guardrails

- ❌ Never touch production code without a green acceptance net first (Phase 0.a). Clean net impossible → make-it-testable-first (0.b), never a fragile test to tick the box.
- ❌ Never a red tree between two iterations (revert rather than pile up).
- ❌ Never mock an internal collaborator to make a refactoring "pass" — Detroit replaces only I/O.
- ❌ No scope creep: work only toward the framed criteria; extra debt → a follow-up, not this loop.
- ❌ No spec slug or issue number inside the code; commits reference the meaning (and the spec or issue in the PR, per `CLAUDE.md`).
- ❌ No endless loop: empty backlog + closed gate → re-plan once; still blocked → stop and report the blocker, no churn. A `blocked` STATUS from the agent stops the loop and surfaces the exact error.
- ❌ No new factory in a characterization test: builders (`test-data-builders.md`).
- ✅ Boy Scout: every touched file leaves at least as clean, within the scope of the diff.
- ✅ Living glossary: a domain term moved or renamed updates `docs/reference/ubiquitous-language.md` in the same change. A term you do not want to settle alone → an open question in the report, not a name invented on the sly.

## Autonomous mode

`/refactoring-campaign autonomous <brief>`, launched by an orchestrator, in a background session with nobody to answer. Without the `autonomous` argument, this section does not apply. The phases are the interactive ones; only the pauses and the delivery change.

### Ground rules

1. Ask no question. If the skill names a default, take it. Otherwise, take the most conservative option.
2. Write every decision on one line — question, options, choice, reason — in the `## Decisions` section of the tracking file.
3. Stay in your branch and worktree. Never push to `master`, never merge, never force-push, never rebase a pushed branch, never `git commit --no-verify`.
4. The net lands in its own commit, before any production change, so a reviewer can validate the definition of "behavior preserved" before reading a single move.
5. A campaign longer than one session resumes from its tracking file: the next session reads the destination, the criteria, the backlog and the log there, and goes on from the first unchecked step.

### Pause by pause

| Interactive pause | What autonomous mode does |
|---|---|
| Missing input or ambiguous goal, ask once | Reread the brief. If it frames no goal, end `NEEDS_HUMAN`, note "goal not measurable: <missing>". |
| 0.a — net impossible to set | Do not touch production code. End `NEEDS_HUMAN`, note "net impossible: <reason>". |
| 0.b — make-it-testable-first | Open three seams at most, without changing a public contract. Beyond, end `NEEDS_HUMAN`, note "make-it-testable-first overflows: <seams>". |
| 0.c — criterion without a measure | Give it a check: a command, a count or a test. Otherwise, end `NEEDS_HUMAN`, note "goal not measurable: <criterion>". |
| 1.3 — strategy not obvious | Take in place. Write the trade-off in the decisions. |
| Phase 2 — STATUS `blocked` or `reverted` | Put the step back at the end of the backlog once. Blocked again, and no step landed → end `NEEDS_HUMAN`, note "step blocked: <error>". |
| Phase 2 — out-of-scope step | Do not do it. Write it as a follow-up in the report. |
| Phase 2 — design STOP | If one option keeps contracts and dependencies unchanged, take it. Otherwise end `NEEDS_HUMAN`, note "human call: <decision>". |
| An access, secret or credential is missing | Work around nothing. End `NEEDS_HUMAN`, note "human gate: <access>". |
| All criteria already true on the base branch | Commit the net alone if it did not exist, then deliver; end `ALREADY_FIXED`, note "goal already reached". |
| Phase 3 — digest report | Write it in the pull request description and the tracking file. |

An end in `NEEDS_HUMAN` pushes nothing.

### Deliver the pull request

1. `git fetch origin` and merge the base branch (default `master`). A conflict that needs a product decision → push nothing, end `NEEDS_HUMAN`.
2. Rerun the net. Red → push nothing, end `NEEDS_HUMAN`, note "net red after the milestone".
3. `/auto-review` on the branch diff; fix each blocking finding and warning inside the TDD cycle; stop after two passes and name what remains in the description.
4. `yarn verify` green, push the branch, `gh pr create --base <base>` — ready for review, not a draft. On failure, end `FAILED` and name the step.

### STATUS block

Your last message is the STATUS block, alone:

```
STATUS: PR_READY | NEEDS_HUMAN | ALREADY_FIXED | FAILED
PR: <url or ->
DECISIONS: <number of decision lines>
NOTE: <one line for the maintainer; names the open criterion when the campaign is not closed>
```

## References

- *Working Effectively with Legacy Code* — Michael Feathers (characterization tests, seams).
- *Refactoring* (2nd ed.) — Martin Fowler (catalogue of named refactorings).
- *The Mikado Method* — Ellnestam & Brolund.
- Agent: `.claude/agents/refactoring-craftsman.md`. Persona: `robert`, preloaded.
- Skills: **`/refactoring`** (the gesture — authoritative), `/clean-code`, `/solid`, `/naming-audit`, `/auto-review`, `/tdd`, `/refactor-feature`.
