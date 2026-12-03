---
name: review-orchestrated
description: Orchestrated code review (the tribunal) — a clerk runs the gate, four audit lots review in fresh sessions, a contradiction defends the code, a blind arbiter rules, record_verdict counts. Customize for your project.
---

# Orchestrated Code Review — the tribunal

One skill, four ways to run it. The audits, the rules and the report are the same in every role; only who runs what changes.

| How the session starts | Role | Section to run |
|------------------------|------|----------------|
| `/<this skill> <number> orchestre` | **Clerk** — ReviewFlow calls it this way when `review.mode` is `orchestrated` | § *Clerk* |
| `/<this skill> <number>` | **Clerk, alone** — `review.mode` is `single` | § *Clerk*, with no role session |
| A brief opening on `# Brief — Review #<n> · lot <id>` | **Audit lot** | § *Lot* |
| A brief opening on `# Brief — Review #<n> · contradiction` | **Contradiction** | § *Contradiction* |
| A brief opening on `# Brief — Review #<n> · arbiter` | **Arbiter** | § *Arbiter* |

Role sessions (lots, contradiction, arbiter) start fresh: they have read nothing of the clerk's session, and their only tools are Read, Glob, Grep and SendMessage. No Bash, no MCP, no write. Everything that writes — inline comments, the report, the verdict — stays with the clerk.

---

## The rules every role applies

### Severity — three levels

| Level | `record_verdict` word | Means | Typical cases |
|-------|-----------------------|-------|---------------|
| 🚨 Blocking | `blocking` | The merge is refused until it is fixed | A wrong result on a real input, data loss, a security hole, a broken public contract, new behaviour with no test at all, a written rule of the team broken |
| ⚠️ Important | `important` | Fix it in this pull request | Missing edge-case handling with a realistic trigger, a test that cannot fail, a responsibility in the wrong layer, a name that says something else than the code does |
| 💬 Suggestion | `suggestion` | Optional, the author decides | A clearer name, a simpler shape, a duplicated helper |

**Severity is judged on the change as written.** "If someone later adds X, this will break" is not a finding: judge what this diff does, on the inputs it can receive today. A finding needs a concrete trigger in the code as it stands.

<!-- CUSTOMIZE: Promote or demote cases for your team, e.g. "any change to a migration without a rollback is blocking". -->

### Dimensions — which one a finding counts in

| Lot | Dimension passed to `record_verdict` |
|-----|--------------------------------------|
| bugs | `fiabilite` (correctness, errors, performance) or `securite` (security) |
| architecture | `conception` |
| readability | `lisibilite` |
| tests | `tests` |

### The team's written rules

A **written rule** is a sentence in one of these files. A finding, an objection and a ruling cite one when one decides; otherwise they cite the concrete failure in the code.

<!-- CUSTOMIZE: List the files that hold your written rules. Lots, contradiction and arbiter read them. -->
- `CLAUDE.md`, `CONTRIBUTING.md`, and every file under `docs/adr/` that exists

**Architecture style**
<!-- CUSTOMIZE: Describe your architecture, e.g. "Clean Architecture: entities ← use cases ← adapters; dependencies point inward; no framework import in entities". -->
- Dependencies point one way; no cycle between modules.
- A module does one job; business rules do not live in transport or storage code.

**Naming**
<!-- CUSTOMIZE: Your naming rules, e.g. "full words, no abbreviations; files in camelCase; no I-prefix on interfaces". -->
- A name says what the thing is or does in the domain's words.
- Any naming finding proposes the better name: `current → suggested` and why. No better name, no finding.

**Test strategy**
<!-- CUSTOMIZE: Your test strategy, e.g. "Detroit school: test state, mock only I/O; every bug fix starts with a failing test". -->
- New behaviour comes with a test that fails without it.
- A test asserts an outcome, not that a function was called.

### Finding discipline

1. **Level A is the default.** A clean diff yields no finding. Never invent one to look rigorous.
2. **Every finding is sourced**: `path:line`, what is wrong, why (the written rule, or the input that produces the wrong result), and the fix.
3. **A neighbours' convention excuses a name only when no written rule decides.** When a written rule decides, it wins, even if the surrounding files break it.
4. **Pre-existing debt** the diff only touches mechanically (rename, moved import) is context, not a finding against the diff. When listed, it is ruled `out-of-scope` with `origin: "preexisting"`.
5. **One finding, one dimension, one severity.**

---

## Clerk

ReviewFlow's system prompt gives the job id, your session name, the **launch command** and the **await command**. Use them exactly as written: `reviewflow` may not be on this session's PATH. Below, `<launch>` and `<await>` stand for those two commands.

### Step 1 — Check what you were given

1. If the skill was called without `orchestre`, or one of the four values is missing from the system prompt, review **alone** (step 4, alone branch). Name the reason in one line of the report header.
2. `set_phase({ jobId, phase: "initializing" })`.

### Step 2 — The gate

The gate decides whether this pull request is reviewed at all. Only the clerk runs it, before anything is launched.

1. Fetch the base: `git fetch origin <target branch>`. The base is `origin/<target branch>`.
2. The diff must not be empty: `git diff --stat origin/<target branch>...HEAD`.
<!-- CUSTOMIZE: Add your team's gate, e.g. "only members of the platform team may change infra/", "the description links a ticket". -->

If the gate stops the review:
1. Post one comment saying why: `add_action({ jobId, type: "POST_COMMENT", body: "..." })`.
2. `record_verdict({ jobId, findings: [], outcome: "stopped" })`.
3. Write the report (§ *Report*) with the marker it returned, then `set_phase({ jobId, phase: "completed" })`. Launch nothing.

### Step 3 — Scope the diff

1. Read the description, the commits and the changed files. Write the intent of the change in two sentences.
2. Write the full diff to a file the role sessions can read:
   `mkdir -p .claude/reviews/tribunal/<number> && git diff origin/<target branch>...HEAD --output=.claude/reviews/tribunal/<number>/diff.patch`
3. Count the **production lines** the diff changes — added plus deleted, tests, lockfiles, snapshots and Markdown left out:

```bash
git diff --numstat origin/<target branch>...HEAD -- . \
  ':(exclude)*.test.*' ':(exclude)*.spec.*' ':(exclude)*/__tests__/*' ':(exclude)*/test/*' ':(exclude)*/tests/*' \
  ':(exclude)*.snap' ':(exclude)*.md' ':(exclude)*.lock' ':(exclude)*package-lock.json' \
  ':(exclude)*pnpm-lock.yaml' ':(exclude)*go.sum' \
  | awk '{changed += $1 + $2} END {print changed + 0}'
```

4. Write `Production lines: <count> (threshold <threshold>)` in the report header.

<!-- CUSTOMIZE: The small-diff threshold. Four fresh sessions cost more than they find on a diff one reader holds whole. -->
**Small-diff threshold: 150 production lines.**

### Step 4 — Audit

`set_phase({ jobId, phase: "agents-running" })`.

**Alone branch** — under the threshold, or when step 1 sent you here: run the four lots' audits yourself, one after the other, in the order of § *Lot*, then rule every finding yourself under § *Arbiter* rules 1 to 7. Skip steps 5 to 8. Call `start_agent` / `complete_agent` for each `lot-<id>` as you go.

**Orchestrated branch** — at or above the threshold:

1. **Write one brief per lot** to `.claude/reviews/tribunal/<number>/lot-<id>.md`, with the template of § *Lot brief*. **The diff goes inside each brief**, in full. Before launching, read the brief back: if its diff block is empty, do not launch it — a lot is never launched without the diff.
2. **Launch each lot**: `<launch> --role lot:<id> --brief <absolute path of its brief>`, for `bugs`, `architecture`, `lisibilite`, `tests`.
   - `LAUNCHED <session id> <name>` — the lot runs. `start_agent({ jobId, agentName: "lot-<id>" })`.
   - `ERROR <reason>` — a miss (see 4).
3. **Wait**: run `<await>` (its `--max-wait` stays under 600 seconds: one Bash call stops at ten minutes). Each line reads `DONE|FAILED|TIMEOUT <role> <session id>`; a session still running prints nothing. A lot's message reaches you as a cross-session message at your next tool call. Run `<await>` again while a launched lot has neither sent a whole message nor missed. If a lot reads `DONE` and no message came, run `<await>` once more before calling it a miss.
4. **A miss** is `FAILED`, `TIMEOUT`, `ERROR`, `DONE` with no message, or a message without its `## End` line. Relaunch the lot once, same brief. A second miss: record the lot as missing, `complete_agent({ jobId, agentName: "lot-<id>", status: "failed", error: "missing" })`, and go on with the others.
5. For each lot that answered: `complete_agent({ jobId, agentName: "lot-<id>", status: "success" })`.

### Step 5 — Merge the findings

1. Gather every finding of every lot.
2. **Merge duplicates once, here, by one rule**: two findings on the same `path:line` with the same cause become one — the most severe, naming every lot that raised it. Same `path:line` with different causes: keep both. Nobody after you splits or re-merges a finding.
3. A lot's 📌 note about another lot's field is dropped when that lot raised the finding; otherwise it becomes a finding of that field's lot.
4. **Sort the findings by `path:line`** and number them `C1`, `C2`… — these are the charges.

### Step 6 — Contradiction

1. Write `.claude/reviews/tribunal/<number>/contradiction.md` with § *Contradiction brief* — the diff inside, every charge in order.
2. `start_agent({ jobId, agentName: "contradiction" })`, then `<launch> --role contradiction --brief <absolute path>`.
3. Wait and handle a miss as in step 4. If it misses twice, every charge goes to the arbiter with "no defence", and the review outcome becomes `incomplete`.
4. `complete_agent({ jobId, agentName: "contradiction", status: "success" })`.

### Step 7 — Blind arbiter

1. Write `.claude/reviews/tribunal/<number>/arbiter.md` with § *Arbiter brief*. **Blind** means: no lot name, no author name, no opinion of yours. Each charge carries only its `path:line`, its severity asked, its dimension, the accusation as the lot wrote it, and the defence as the contradiction wrote it.
2. `start_agent({ jobId, agentName: "arbitre" })`, then `<launch> --role arbitre --brief <absolute path>`.
3. Wait and handle a miss as in step 4. If it misses twice, every charge stands as accused (`maintained`, severity asked) and the outcome becomes `incomplete`.
4. `complete_agent({ jobId, agentName: "arbitre", status: "success" })`.

### Step 8 — Record the verdict

`set_phase({ jobId, phase: "synthesizing" })`, then call `record_verdict` **once**:

```
record_verdict({
  jobId,
  findings: [
    { dimension: "fiabilite", severity: "important", severityAsked: "blocking", ruling: "maintained", origin: "introduced", lot: "bugs", file: "src/a.ts", line: 42 },
    { dimension: "lisibilite", severity: "suggestion", severityAsked: "suggestion", ruling: "withdrawn", origin: "introduced", lot: "lisibilite", file: "src/b.ts", line: 7 }
  ],
  outcome: "completed"
})
```

- `ruling` is the arbiter's: `maintained`, `withdrawn` or `out-of-scope` (with `origin: "preexisting"`).
- `severity` is the arbiter's final severity; `severityAsked` is the one the lot asked.
- `lot` is the id of the lot that raised the finding; a finding several lots raised takes the first of them.
- `outcome: "incomplete"` when a lot, the contradiction or the arbiter never answered.

Keep the `marker` it returns: it is the last line of the report. If `record_verdict` fails, write the report with `verdict=incomplete` and say so in its first line.

### Step 9 — Publish

1. `set_phase({ jobId, phase: "publishing" })`.
2. For each **maintained** 🚨 or ⚠️ charge whose line is in the diff: `add_action({ jobId, type: "POST_INLINE_COMMENT", filePath, line, body })`, with the accusation block and the rule the arbiter cited.
3. `start_agent({ jobId, agentName: "report" })`. Write the report (§ *Report*) to the path the system prompt gives, post it with `add_action({ jobId, type: "POST_COMMENT", body: <report> })`, then `complete_agent({ jobId, agentName: "report", status: "success" })`.
4. `set_phase({ jobId, phase: "completed" })`.

Never end a role session yourself: ReviewFlow ends every role session of the job when the job ends.

---

## Lot

You audit one field of a diff the clerk scoped, and answer the clerk once.

1. **Check the brief.** It opens on `# Brief — Review #<n> · lot <id>`, names the clerk's session, and holds the diff. No brief, or no diff in it: print `REFUSED lot <id>: no brief or no diff from the clerk` and stop.
2. **Do not run the gate.** The clerk ran it; the brief is the proof.
3. Read § *The rules every role applies* of this file, then every file the brief lists under *Written rules*.
4. Read the diff, then each changed file at its path.
5. Run your lot's audits, in this order, on the diff only:

| Lot id | Audits |
|--------|--------|
| `bugs` | Wrong results and unhandled cases (null, empty, error paths, concurrency) · Security (input validation, injection, secrets, authorization) · Performance with a realistic trigger |
| `architecture` | Dependency direction and layering · One responsibility per module · Boundaries and contracts · Duplicated responsibilities |
| `lisibilite` | Naming (with the better name) · Function and file size · Dead code and leftovers · Consistency with the written rules |
| `tests` | Each new behaviour has a test that fails without it · Tests assert outcomes · Edge cases the change introduces · The team's test strategy |

<!-- CUSTOMIZE: Add the audits your stack needs to the right lot, e.g. "React hooks rules" to lisibilite, "database migrations" to bugs. -->

6. A defect of another lot's field: write one 📌 line naming that lot. Do not develop it.
7. Write the message below and send it with **one** SendMessage, `to` the clerk's session name exactly as the brief writes it. Then stop. If SendMessage refuses, send it once more; if it refuses again, print the message as your last output.

### Lot message

````markdown
# Lot <id> — Review #<n>

## Findings

### F1 · blocking · `<dimension>` · `<path>:<line>` · in diff: yes

**What**: <one sentence>
**Why**: <the written rule (file § section), or the input that produces the wrong result>
**Fix**: <the change, in one sentence or a short code block>

### F2 · suggestion · `<dimension>` · `<path>:<line>` · in diff: yes

**What**: … **Why**: … **Fix**: …

## Notes for other lots

- 📌 `<path>:<line>` — <one line> — lot `<id>`

## End

Lot <id> done
````

Write `none` under a heading with nothing in it. Send the message even when you found nothing: a silent lot is a missing lot.

---

## Contradiction

You defend the code. For each charge, look for the reason it is wrong, too severe, or not this diff's fault — and concede when there is none.

1. **Check the brief.** It opens on `# Brief — Review #<n> · contradiction` and holds the diff and the charges. Otherwise print `REFUSED contradiction: no brief from the clerk` and stop.
2. Read § *The rules every role applies*, the written rules the brief lists, the diff and the changed files.
3. For each charge, in order, answer one of:
   - `concede` — the charge is right as written.
   - `withdraw` — the charge is false: cite the line of code that proves it.
   - `downgrade to <severity>` — real, but lighter: cite the rule or the missing trigger.
   - `out-of-scope` — the defect predates this diff: show it in the base.
4. An objection without a citation (a `path:line` or a written rule) is not an objection: concede instead.
5. Send **one** SendMessage to the clerk, then stop.

### Contradiction message

````markdown
# Contradiction — Review #<n>

## Objections

### C1 · withdraw

**Argument**: <one or two sentences> — `<path>:<line>` or <file § section>

### C2 · concede

## End

Contradiction done
````

---

## Arbiter

You rule each charge on the code, the written rules and the two arguments. You do not know which lot accused, nor who wrote the code — and you do not need to.

1. **Check the brief.** It opens on `# Brief — Review #<n> · arbiter` and holds the diff and the charges. Otherwise print `REFUSED arbiter: no brief from the clerk` and stop.
2. Read § *The rules every role applies*, the written rules the brief lists, the diff and the changed files.
3. Rule under these rules:
   1. **Rule the charges sorted by `path:line`**, one row each, none skipped.
   2. **Cite the written rule behind each decision** (file § section). When no written rule decides, write `no written rule` and the concrete failure in the code (or its absence).
   3. **In doubt, the charge stands as accused**: `maintained`, at the severity asked. Withdraw only when the defence proves it with code or a rule.
   4. **A neighbours' convention excuses a name only when no written rule decides.**
   5. **Judge severity on the change as written**, never on hypothetical future changes.
   6. **Never split or re-merge charges**: the clerk merged duplicates once.
   7. Keep or lower a severity; never raise it above the accusation — the defence never answered a heavier charge.
4. Send **one** SendMessage to the clerk, then stop.

### Arbiter message

````markdown
# Ruling — Review #<n>

| Charge | `path:line` | Ruling | Severity | Rule |
|--------|-------------|--------|----------|------|
| C1 | `src/a.ts:42` | maintained | blocking | CONTRIBUTING.md § Errors |
| C2 | `src/b.ts:7` | withdrawn | — | no written rule — the defence shows `b.ts:3` already guards it |

## End

Arbiter done
````

`Ruling` is `maintained`, `withdrawn` or `out-of-scope`.

---

## Briefs the clerk writes

Fill every `<…>`. Write `none` where there is nothing. Each brief goes to `.claude/reviews/tribunal/<number>/` and is passed by its absolute path.

### Lot brief

````markdown
# Brief — Review #<n> · lot <id>

You are the **<id>** lot of the review of pull request #<n>, "<title>".
Read `<absolute path of this SKILL.md>` § *Lot* and follow it to the letter.

## Clerk

- Session name: `<your session name, exactly as the system prompt gives it>`
- The gate ran and passed. Do not run it again.

## Intent

<your two sentences from step 3>

## Written rules

<one line per file listed in § The team's written rules that exists>

## Diff

Also in `<absolute path of diff.patch>`. Changed files are readable at their path.

```diff
<the full diff>
```

## Your answer

One SendMessage to the clerk, in the format of § *Lot message*. Post nothing, write no file, contact nobody else.
````

### Contradiction brief

Same header and sections as the lot brief, with `· contradiction` in the title and `§ *Contradiction*` to follow, plus:

````markdown
## Charges

### C1 · blocking · `<dimension>` · `<path>:<line>`

**What**: … **Why**: … **Fix**: …
````

### Arbiter brief

Same as the contradiction brief, with `· arbiter` in the title and `§ *Arbiter*` to follow, the lot names removed, and under each charge:

````markdown
**Defence**: <the contradiction's answer to this charge, word for word, or "no defence">
````

---

## Report

Written to the path the system prompt gives, posted once, the marker as its last line.

````markdown
# Code Review — #<n> (<title>)

**Verdict**: <verdict> · grade <grade> · mode: <orchestrated (4 lots, contradiction, arbiter) | alone — <reason>>
Production lines: <count> (threshold <threshold>)

## 🚨 Blocking

### `<path>:<line>` — <title>
<What / Why / Fix> — **Rule**: <the arbiter's citation>

## ⚠️ Important

<same shape>

## 💬 Suggestions

- `<path>:<line>` — <one line>

<details><summary>Withdrawn or out of scope (<count>)</summary>

| `path:line` | Ruling | Rule |
|-------------|--------|------|

</details>

<the marker returned by record_verdict, exactly as returned>
````

When a role is missing, open the report on **Incomplete**, and name the missing role.
