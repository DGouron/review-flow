---
title: Review Skills Guide
---

# Review Skills

A review skill is a Claude Code `SKILL.md` that says what to audit. Reviewflow runs it in the MR worktree; the skill rules its findings through the [`record_verdict`](../reference/mcp-tools.md#record-verdict) MCP tool and prints the marker it returns.

## How a verdict is computed

![Findings are ruled, each dimension takes its worst retained finding, the overall grade takes the worst dimension](/media/verdict-rules.svg)

| Rule | Value |
|------|-------|
| Severity → grade | `blocking` D · `important` C · `suggestion` B · `note` A |
| Retained findings | `maintained` and `boy-scout` only |
| Dimension grade | Worst retained finding of the dimension; `sante` also takes `health`, the only source of E |
| Overall grade | Worst dimension grade |
| Verdict | `changes` when a `blocking` or `important` finding is retained, otherwise `ready` |

Change the findings below; the result comes from the same `recordVerdict` function the server runs.

<ClientOnly>
  <VerdictPlayground />
</ClientOnly>

**Quality gate**: with `qualityThreshold` set in the [project config](./project-config.md), approval needs a verdict, no open blocker, `ready`, and a grade within the threshold.

## Minimal skill

`.claude/skills/my-review/SKILL.md`:

```markdown
---
name: my-review
description: My project's code review skill
---

# Code Review

1. Read the changed files
2. Check for bugs, security issues and code smells
3. Rule every finding, then call the `record_verdict` MCP tool once
4. Write the report, ending with the `marker` returned by `record_verdict`

## Output Format

# Review Report
## Summary
## Blocking Issues
## Suggestions

[REVIEW_STATS:...]   ← the marker returned by record_verdict, printed as is
```

| Frontmatter | Required | Description |
|-------------|----------|-------------|
| `name` | Yes | Unique identifier, kebab-case |
| `description` | Yes | Shown in the Claude Code skill list |

## Point the project at it

`.claude/reviews/config.json`:

```json
{
  "github": true,
  "gitlab": false,
  "provider": "anthropic",
  "model": "sonnet-4",
  "reviewSkill": "my-review"
}
```

| Field | Type | Description |
|-------|------|-------------|
| `github` / `gitlab` | boolean | Platforms to enable |
| `provider` | string | `anthropic` (default) runs reviews; `openai`, `gemini` and `ollama` are selectable but cannot run reviews yet |
| `model` | string | Model from the provider catalog, e.g. `sonnet-4` |
| `reviewSkill` | string | Skill for first reviews |
| `reviewFollowupSkill` | string | Optional skill for follow-ups |

Full schema: [Project Configuration](./project-config.md).

## Progress agents

Declare agents in `config.json`, then call the matching MCP tools from the skill with the same `name`; the dashboard tracks each one. The agents, without `threads` and `report`, are also the audit scope ReviewFlow writes into the review's system prompt.

```json
{
  "agents": [
    { "name": "architecture", "displayName": "Architecture" },
    { "name": "security", "displayName": "Security" },
    { "name": "testing", "displayName": "Testing" }
  ]
}
```

```
start_agent({ jobId, agentName: "architecture" })
... analysis ...
complete_agent({ jobId, agentName: "architecture", status: "success" })
```

## Orchestrated reviews (the tribunal)

With `review.mode: "orchestrated"`, a review is no longer one session. ReviewFlow starts the review skill as a **clerk** (`/<skill> <number> orchestre`), which:

1. runs the gate, then counts the production lines of the diff (tests, lockfiles, snapshots and Markdown excluded);
2. under the small-diff threshold (150 lines by default), reviews alone, like `single`;
3. otherwise briefs four **lots** — `lot:bugs`, `lot:architecture`, `lot:lisibilite`, `lot:tests` — with the diff in each brief, launches them with `reviewflow session launch` and waits with `reviewflow session await`;
4. merges duplicates once, sorts the findings by `path:line`, then hands them to a **contradiction** that defends the code and a **blind arbiter** that rules each one, citing the written rule behind it;
5. records the arbiter's rulings with `record_verdict` and publishes the report.

Each role runs in a fresh session with Read, Glob, Grep and SendMessage only; the dashboard replays the hearing in its Tribunal view. A follow-up always stays a single session.

| | `single` | `orchestrated` |
|--|----------|----------------|
| Sessions per review | 1 | clerk + 4 lots + contradiction + arbiter |
| Duration | minutes | up to `review.orchestratedTimeoutMinutes` (45 by default) |
| Tokens | 1× | several times more: each role re-reads the diff |
| Small diffs | — | reviewed alone by the clerk, same cost as `single` |
| Best for | everyday pull requests | risky or large changes, findings you want argued before they are posted |

### Enable it

- **New project**: run `reviewflow setup` and pick **Orchestrated** at the review-mode question. It writes `review.mode` and the `review-orchestrated` template as your review skill.
- **Existing project**: copy `templates/<en|fr>/review-orchestrated/SKILL.md` into `.claude/skills/<your skill>/`, then set:

```json
{
  "reviewSkill": "review-code",
  "review": { "mode": "orchestrated" }
}
```

Fill the `<!-- CUSTOMIZE: -->` markers of the template — written-rule files, architecture style, naming, test strategy — so the arbiter has rules to cite. Role models and timeouts: [Project Configuration](./project-config.md).

## Thread actions and errors

Markers and MCP actions become `glab` / `gh` calls; see the [Markers Reference](../reference/markers.md) for every command and thread ID format. A failed thread action is logged and never blocks the next one; an invalid thread ID logs a 404.

## Test locally

```bash
cd /path/to/your/repo
claude -p "/my-review 123"
```

Check the report structure, the `[REVIEW_STATS:...]` line and the thread IDs.

**See also**: [Markers](../reference/markers.md) · [MCP Tools](../reference/mcp-tools.md) · [Configuration](../reference/config.md) · [Example skills](https://github.com/DGouron/review-flow/tree/master/examples/skills) · [Troubleshooting](./troubleshooting.md)
