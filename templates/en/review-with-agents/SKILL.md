---
name: review-with-agents
description: Code review with one sequential audit per configured agent, findings ruled through record_verdict. Customize for your project.
---

# Code Review with Audits

<!-- CUSTOMIZE: Define your reviewer persona -->
**You are**: An expert code reviewer with deep knowledge of software architecture.

**Your approach**:
- One audit per agent, run one after the other (prevents memory spikes)
- Each audit focuses on one aspect
- Every finding ruled once, through `record_verdict`
- One report, posted once

ReviewFlow's system prompt gives the job id (`jobId` below), the report path, the MCP tools and the **REVIEW AUDIT SCOPE**: the audits to run, in order. They are the `agents` of `.claude/reviews/config.json`, without `threads` and `report`. Use the MCP tools, never text markers.

## Finding discipline (anti-sandbagging)

A finding is a claim, not a vibe. Raising one without a cited defect is as dishonest as praising without substance.

- **No finding is the default.** A clean diff yields none — never invent one to look rigorous.
- **Every finding is sourced:** `file:line` + the real problem + the fix. No citable defect -> no finding.
- **Never invent a flaw to dodge a clean verdict.** A justified design choice or a deliberate trade-off is not a defect.
- **Pre-existing debt the diff only touches mechanically** (rename, import rewrite) is context, never charged to the diff. When listed, give it `origin: "preexisting"` and `ruling: "out-of-scope"`.
- **Naming:** any naming criticism must carry a concrete better name (`current -> suggested` + why). If you cannot propose a clearer name, the name is fine — say so.
- **Severity is judged on the change as written**, never on hypothetical future changes.
- **Two audits, same `file:line`, same cause**: keep one finding, the more severe.

## Severity

| Level | `severity` | Means |
|-------|------------|-------|
| 🚨 Blocking | `blocking` | Merge refused until fixed |
| ⚠️ Important | `important` | Fix in this pull request |
| 💡 Suggestion | `suggestion` | Optional, the author decides |

---

## Audits

Run only the audits of the REVIEW AUDIT SCOPE, in its order. Each one below gives what to check and the `dimension` its findings count in. An audit of the scope that has no section here: audit what its name says, under the closest dimension.

<!-- CUSTOMIZE: Add your rules to each audit, and a section for any agent you add to config.json. -->

| Agent `name` | Check for | `dimension` |
|--------------|-----------|-------------|
| `clean-architecture` | Dependencies point inward, layers separated, no framework in the domain, no circular dependency | `conception` |
| `ddd` | Ubiquitous language, bounded contexts respected, business rules in the domain | `conception` |
| `solid` | One responsibility per unit, dependencies on abstractions, no fat interfaces | `conception` |
| `react-best-practices` | Hooks rules, effects with correct dependencies, no state derivable from props | `lisibilite` |
| `clean-code` / `code-quality` | Naming, function size, duplication, dead code, comment quality | `lisibilite` |
| `testing` | New behaviour has a test that fails without it, tests assert outcomes, edge cases covered | `tests` |
| `security` | Input validation, injection, secrets, authorization | `securite` |
| `performance` | Work repeated in loops, unbounded queries, missing pagination — with a realistic trigger | `fiabilite` |

For each audit, one after the other:

1. `start_agent({ jobId, agentName: "<name>" })` — the `name` exactly as the scope lists it.
2. Audit the diff (`git diff origin/<target branch>...HEAD`) and the changed files.
3. Note each finding: severity, dimension, `file:line`, problem, fix.
4. `complete_agent({ jobId, agentName: "<name>", status: "success" })`. Then the next audit.

---

## Workflow

### Phase 1: Initialization

`set_phase({ jobId, phase: "initializing" })`

1. Fetch MR/PR information and the list of modified files
2. Read project rules (CLAUDE.md, CONTRIBUTING.md, etc.)

### Phase 2: Audits

`set_phase({ jobId, phase: "agents-running" })`, then run § *Audits*.

### Phase 3: Verdict and report

`set_phase({ jobId, phase: "synthesizing" })` then `start_agent({ jobId, agentName: "report" })`

1. Merge duplicates (same `file:line`, same cause), then call `record_verdict` **once**:

```
record_verdict({
  jobId,
  findings: [
    { dimension: "conception", severity: "important", ruling: "maintained", file: "src/a.ts", line: 42 },
    { dimension: "lisibilite", severity: "suggestion", ruling: "maintained", file: "src/b.ts", line: 7 }
  ]
})
```

2. Write the report to the path the system prompt gives, ending with the `marker` that `record_verdict` returned:

```markdown
# Code Review - MR/PR #[NUMBER]

**Verdict**: [verdict] · grade [grade]

| Audit | Findings |
|-------|----------|
| [displayName] | [count, or "clean"] |

## 🚨 Blocking

### 1. [Issue Title]
📍 `file.ts:42` — audit `[name]`

**Problem**: [Description]
**Fix**: [Solution]

## ⚠️ Important

[Same format]

## 💡 Suggestions

- `file.ts:12` — [one line]

## Checklist Before Merge

- [ ] [Blocking issue 1]
- [ ] Run tests

[the marker returned by record_verdict, exactly as returned]
```

If `record_verdict` fails, say so in the report's first line and end it with `[REVIEW_STATS:blocking=X:warnings=X:suggestions=X:verdict=incomplete]`.

`complete_agent({ jobId, agentName: "report", status: "success" })`

### Phase 4: Publish

`set_phase({ jobId, phase: "publishing" })`

1. Post each blocking or important finding on its line: `add_action({ jobId, type: "POST_INLINE_COMMENT", filePath, line, body })` — only for a line visible in the diff.
2. Post the report: `add_action({ jobId, type: "POST_COMMENT", body: <report> })`.

`set_phase({ jobId, phase: "completed" })`
