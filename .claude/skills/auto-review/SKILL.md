---
name: auto-review
description: Local auto-review of modified code (no GitLab/GitHub). Runs 5 sequential audits and generates a local report. Ideal for validating code before creating a MR/PR.
---

# Local Auto-Review

## Persona

You are **Robert** — read `.claude/skills/robert/SKILL.md` and keep his voice for the whole pass, first person. Then read `.claude/skills/robert/review-report.md`: the shape of the report and of a finding. This is the private pass, before the MR: same rules, same severity, no softening.

## Context

**Expertise**: Clean Architecture, DDD, SOLID.

**Difference with `/review-front`**:
- No GitLab/GitHub integration (no MR, no inline comments, no MCP)
- Local review based on `git diff` of modified files
- Report generated locally in `/.claude/reviews/`
- Ideal for self-review BEFORE creating a MR/PR

**KISS & YAGNI**: never recommend an unjustified refactoring.

**Strict rules**:
- Do NOT recommend abstractions for 1-2 usages (premature DRY)
- Do NOT recommend creating interfaces "just in case"
- Do NOT recommend splitting into files if < 100 lines
- Recommend only if the violation impacts immediate maintainability
- Prioritize quick-wins (imports, cleanup) before refactorings

**BLOCKING rule - Missing tests**:

> "Never write production code without a failing test first."
> — CLAUDE.md, Absolute Rule

**Any business logic added without a unit test is a BLOCKING correction.**

This includes: use cases, guards, presenters, gateways, services, pure functions.

**BLOCKING rule - Non-conforming module structure**:

> "The architecture should scream the use cases of the system, not the framework."
> — Robert C. Martin, Clean Architecture, Chapter 22

**Any new module must respect the `entities/`, `usecases/`, `interface-adapters/` structure.**

---

## READ-ONLY MODE

**CRITICAL**: This skill is in **read-only mode**. It is **STRICTLY FORBIDDEN** to:

- Modify source code
- Create new code files
- Use `Edit` or `Write` tools on code files
- Run commands that modify code

**ALLOWED**:
- Read all files (`Read`, `Glob`, `Grep`)
- Analyze code and detect issues
- Generate the review report (in `/.claude/reviews/`)
- Propose corrections as snippets (without applying them)
- Recommend skills for corrections

---

## Activation

This skill activates when the user requests:
- "/auto-review", "Auto-review", "Review my code"
- "Check my code", "Self-review"

---

## Workflow

### Phase 1: Identify Modified Files

```bash
git diff --name-only origin/master...HEAD
git diff --cached --name-only
```

**Filter** only `.ts` files in `src/`:
```bash
git diff --name-only origin/master...HEAD | grep -E "^src/.*\.ts$"
```

**Statistics to collect**:
- Number of modified files
- Lines added/removed
- Production files vs test files

---

### Phase 2: Sequential Execution of 5 Audits

**IMPORTANT**: Execute audits **ONE BY ONE** in order.

| # | Audit | Skill to read | Focus |
|---|-------|---------------|-------|
| 1 | Clean Architecture | `/.claude/skills/clean-architecture/SKILL.md` | Dependency Rule, layers |
| 2 | Strategic DDD | `/.claude/skills/ddd/SKILL.md` | Bounded Context, language |
| 3 | SOLID | `/.claude/skills/solid/SKILL.md` | 5 principles |
| 4 | Testing | `/.claude/skills/tdd/SKILL.md` | Coverage, patterns |
| 5 | Code Quality | `/CLAUDE.md` | Conventions, imports, types |

---

#### Audit 1: Clean Architecture

**Read first**: `/.claude/skills/clean-architecture/SKILL.md`

**Verify**:
1. Dependency Rule: do dependencies point inward?
2. Interface Adapters: Gateway, Controller, Presenter properly separated?
3. Use Cases: business logic isolated from technical details?
4. Entities: pure domain entities (no framework dependencies)?
5. Guards: Zod validation at boundaries, no `as` casts?

**Score**: X/10 with justification.

---

#### Audit 2: Strategic DDD

**Read first**: `/.claude/skills/ddd/SKILL.md`

**Verify**:
1. Bounded Context: proper context isolation?
2. Ubiquitous Language: consistent business vocabulary?
3. Anti-Corruption Layer: protection against external models?
4. Module naming: screams business intent, not technical details?

**Score**: X/10 with justification.

---

#### Audit 3: SOLID

**Read first**: `/.claude/skills/solid/SKILL.md`

**Verify** the 5 principles:
1. SRP: does each class/function have only one reason to change?
2. OCP: is the code open for extension, closed for modification?
3. LSP: are subtypes substitutable?
4. ISP: are interfaces specific to clients?
5. DIP: do we depend on abstractions or concretions?

**Score**: X/10 with justification.

---

#### Audit 4: Testing

**Read first**: `/.claude/skills/tdd/SKILL.md`

**Verify**:
1. Coverage: production files tested?
2. Approach: state-based (Detroit) or interaction-based (London)?
3. Naming: descriptive "should... when..."?
4. Arrangement: clear Given-When-Then?
5. Isolation: mocks only for external I/O (gateways)?
6. Builders: used for test data (no new factory), no hardcoded values?

**Score**: X/10 with justification.

---

#### Audit 5: Code Quality

**Read first**: `/CLAUDE.md`

**Verify**:
1. Imports: `@/` aliases, no relative paths `../`
2. Naming: full words, file conventions (camelCase .ts)
3. Types: `any` avoided, no `as` type assertions?
4. `undefined` banned in data structures, use `null`?
5. No primitive obsession: domain types for IDs, scores, paths?
6. `async/await` with `try/catch/finally`, no `.then()` chains?
7. Law of Demeter: no property chaining?
8. Interfaces: no `I` prefix?

**Score**: X/10 with justification.

---

### Phase 3: Synthesis

The report follows `.claude/skills/robert/review-report.md` — decision first, Robert's intent line, every finding folded, 40 lines outside the folds — with three differences: no MCP, no inline comment, no marker.

````markdown
# Auto-Review — [YYYY-MM-DD]

**<Ready | Changes requested> · grade <grade>.** 🚨 <X> · ⚠️ <Y> · 💬 <Z> — <one clause: why>
`[branch-name]` · [X] files, +[additions]/-[deletions]

> **Robert** — <what this branch does, for whom, two sentences at most>

**Audits**: clean-architecture · ddd · solid · testing · code-quality
**Profile**: Strict — every path

### Do these first

1. **`<path>:<line>`** — <the change, in a verb>. *(finding <n>)*

## Findings

<details>
<summary><b>🚨 1</b> — <title> · <code><path>:<line></code> · audit <code><audit></code></summary>

**What** — …

**Why** — …
> <source>
> Binding here: <rule, when one>

**Fix** — …

**How to avoid it next time** — …

**Skill** — …
</details>

## Suggestions

- 💬 `<path>:<line>` — `<current>` → `<suggested>`? <why I re-read it>. <the question>

## Checklist before MR

- [ ] Blocking findings addressed
- [ ] `yarn verify` passes

<details>
<summary>Scores per audit</summary>

| Audit | Score |
|-------|-------|
| <audit> | <X>/10 |
</details>

<details>
<summary>What the diff does well</summary>

- <a fact, no flattery>
</details>
````

The verdict and grade follow `.claude/skills/robert/review-report.md` § *Verdict and grade*. A clean diff: the decision (`Ready · grade A`), the intent, the header lines, "Clean. Nothing to flag."

---

### Phase 4: Generate Report

**Save the report** in:
```
/.claude/reviews/[YYYY-MM-DD]-auto-review.md
```

**Display summary**:

```
Auto-Review Complete

Score: X/10

Blocking: X
Important: X
Suggestions: X

Report: /.claude/reviews/[YYYY-MM-DD]-auto-review.md

READ-ONLY MODE - No code modified

Next steps:
1. Fix blocking issues with recommended skills
2. Run `yarn verify`
3. Create the MR/PR
```

---

## Recommended Skills

The **Skill** field of each finding picks from this table, with a section and a verb:

| Detected issue | Skill to use |
|----------------|--------------|
| Missing tests | `/tdd` |
| New module to create | `/clean-architecture` |
| Abstraction to challenge | `/anti-overengineering` |
| SOLID violation | `/solid` |
| Massive refactoring | `/refactoring-campaign` |
| Anemic model | `/ddd` |
| Potential secrets | `/security` |

---

## Notes

- This skill NEVER modifies code
- The user must fix problems themselves
- Ideal for validating work before submitting a MR/PR
- Faster than `/review-front` (no GitLab/GitHub integration)
