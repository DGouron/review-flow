---
name: refactoring
description: The refactoring gesture itself — which named move to apply, on which signal, and how to execute it without breaking green. A building block preloaded by the agents that write code, and loaded directly when a session talks about refactoring — this skill carries the word, not the campaign. Restricted catalogue of the moves that survive SUPER GREEN (Extract Value Object, Extract Class, Move Method, Replace Conditional with Polymorphism, Inline, Split Phase, Introduce Parameter Object), the three that die at zero debt and what their presence signals, the safety discipline, and the Mikado / seams case when a move cannot be done in one step. For a goal-driven campaign (net, backlog, gate, report) → `refactoring-campaign`; for a refactoring driven by a spec in `docs/specs/` → `refactor-feature`.
triggers:
  - "refactor"
  - "refactoring"
  - "extract (class|method|value object)"
  - "move method"
  - "inline"
  - "duplication"
  - "feature envy"
---

# Refactoring — the gesture

**Change the structure without changing the behavior.** This skill says *which* move to make, *on which signal*, and *how* to execute it safely. It is the 🔵 REFINING phase of the TDD cycle and the inside of every step of a campaign.

A building block preloaded through `skills:`, like `robert` — with one deliberate difference: **it keeps the triggers of the word "refactor"**. That is the point of the split. An agent thinking "I am refactoring" must load this catalogue, not the orchestration of `refactoring-campaign`, which only triggers on campaign vocabulary (technical debt, migration, strangler, mikado).

**Voice**: Robert (`.claude/skills/robert/SKILL.md`), Refactorer facet.

## Boundary with the neighbouring skills

| Question | Skill |
|---|---|
| **Which gesture, on which signal, executed how** | **this skill** |
| A goal at module or debt scale: net, backlog, exit gate, report | `refactoring-campaign` |
| A refactoring specified in `docs/specs/`: contract tests, planner, batches | `refactor-feature` |
| What the code should look like: naming, size, smells | `clean-code` |
| Where the responsibility goes: SRP, OCP, LSP, ISP, DIP | `solid` |
| Whether the abstraction should exist at all | `anti-overengineering` |
| The cycle around the gesture | `tdd` |

`clean-code` and `solid` give **the destination**. This skill gives **the path**, and guarantees we get there without breaking green.

## The gesture invents nothing: it is revealed

Since SUPER GREEN (`tdd`), code is born already named, split and placed. There is no **repair** refactoring left — only **revealing** refactoring: what the cycle just made visible, and that could not be anticipated at SUPER GREEN time.

**"No refining required" is a valid outcome, and often the right one.** An agent that finds no triggered move must not invent one: premature abstraction costs more than the duplication it claims to avoid.

## From signal to move

A move triggers on an **observable signal**, never on an impression. No signal → no gesture.

| Observed signal | Move | Catalogue name |
|---|---|---|
| The same primitives travel together for the **third** time | Extract a value object — a **class** carrying behavior (`*.valueObject.ts`, private constructor, `static create`), not a `readonly` type | *Extract Value Object* |
| A **second** responsibility appeared in the module | Extract the class | *Extract Class* |
| A method uses another object's data more than its own | Move the method to the owner of the data | *Move Method* (signal: *feature envy*) |
| Third branch of the same `switch` / `if` on a type | Replace with polymorphism (or a mapping object) | *Replace Conditional with Polymorphism* |
| An abstraction created in an earlier cycle still has a single use | Remove it, put the body back at the call | *Inline* — the most underrated |
| A function computes then decides in the same breath | Separate the two times | *Split Phase* |
| The same parameter triad appears in a **third** call | Group into a parameter object | *Introduce Parameter Object* |
| The next red test would require mocking an internal collaborator | **Do not write it.** Fix the coupling first — the test denounces the structure | (`solid`, DIP) |

The last case reverses the phase: refactoring stops being the cleanup *after* the cycle and becomes the unblocking *before* the next one.

### The rule of three — the single threshold

**Every repetition signal of the table above counts at the third occurrence**, without exception: value object, parameter object, polymorphism. When in doubt, this rule decides.

Two occurrences are not a duplication: they are two occurrences. Extract at the **third**, when the common shape is known instead of guessed. Extracting at the second is betting on an abstraction — and being wrong costs more than waiting one cycle.

## The three moves that die — at zero debt

On code written **in the current cycle**, these gestures are no longer wins:

| Gesture | What it signals |
|---|---|
| Tidying `Extract Method` | SUPER GREEN wrote a function it knew was too big |
| Repair `Rename` | SUPER GREEN set a name it knew was wrong |
| Placement `Move File` | SUPER GREEN wrote in the wrong folder |

> **If you have to rename what you just wrote, SUPER GREEN failed — the refactor did not succeed.**

Hence the metric that checks SUPER GREEN holds: **count these three gestures on code of the same cycle. The target is zero**; every occurrence is a regression to understand, not one more line in the report.

**This rule applies at zero debt, never on legacy.** Existing code was not written in SUPER GREEN: tidying it is real, legitimate work, and the daily bread of `refactoring-campaign` and `refactor-feature`. SUPER GREEN settles the debt we were about to create, never the debt that already exists.

## Safety discipline — non-negotiable

1. **Green before.** A refactoring that starts on red is not a refactoring, it is a disguised debug.
2. **One move at a time.** Two gestures mixed in a diff, and nobody knows which one broke the test.
3. **Zero behavior change in the same step.** If the gesture requires changing an existing test, it is no longer a refactoring — go back through a RED.
4. **Green after, before the next step.** The runner (`yarn test:ci <path>`, then `yarn verify` before signing off), not a reading of the diff.
5. **Separate commit** from the behavior change, always (`refactor(<scope>): …`, `.claude/rules/scope-discipline.md`).

## When the move cannot be done in one go

On legacy, the target is sometimes out of reach in one green step. Two techniques, in this order:

- **Seams (Feathers)** — open an injection point to make the area testable *before* touching it (constructor injection of a gateway contract, extract-and-override, sprout or wrap method). The seam is a step of its own, tested, committed alone.
- **Mikado** — try the move, note what breaks, **revert** (`git checkout .`), handle the prerequisites first, try again. The prerequisite graph is read from the leaves to the root. Reverting is part of the method: a Mikado that never goes back is not a Mikado. Full workflow and tracking file: `refactoring-campaign` → `references/mikado-strangler.md`.

Both techniques serve an implementation phase that touches legacy as much as a campaign — they are not reserved for `refactoring-campaign`.

## Display

The 🔵 REFINING phase renders in the format of `tdd` § *Display format*: phase line, named move, the signal that triggered it. No move: `∅ no refining required` and the reason in three words.

## Anti-patterns to block

- A move without a nameable observable signal.
- Extracting at the second occurrence.
- Two moves in the same step.
- Changing a test during a refactoring.
- `Extract Method` / `Rename` / `Move File` on code of the current cycle → SUPER GREEN regression, to be treated as such.
- Inventing a refining so the phase is not empty.
- Applying "tidying is dead" to legacy.

## References

- *Refactoring* (2nd ed.) — Martin Fowler, the full catalogue of named moves.
- *Working Effectively with Legacy Code* — Michael Feathers, seams.
- *The Mikado Method* — Ellnestam & Brolund.
- Smells guide in `CLAUDE.md` § Refactoring: https://refactoring.guru/refactoring/smells
