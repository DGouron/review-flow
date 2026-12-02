# review-orchestrated

The orchestrated review — the tribunal. One clerk session, four audit lots in fresh sessions, a contradiction that defends the code, a blind arbiter that rules, and `record_verdict` that counts.

## Overview

```
clerk ── gate ── scope ──┬─ small diff ──► reviews alone ─────────────────────┐
                         └─ lot:bugs · lot:architecture ·                     │
                            lot:lisibilite · lot:tests  (diff in each brief)  │
                                   │ findings                                 │
                                   ▼                                          ▼
                          merge once, sort by path:line ─► contradiction ─► blind arbiter ─► record_verdict ─► report
```

- Each lot reads the diff with fresh eyes, in its own session.
- The contradiction argues for the code; the arbiter, who never learns which lot accused, rules every charge and cites the written rule behind it.
- Under the small-diff threshold (150 production lines), the clerk reviews alone: four sessions cost more than they find on a small diff.
- The report speaks as Robert, the team's senior dev: the decision first, the intent in two sentences, each finding folded as What → Why (sourced) → Fix → How to avoid it next time → Skill, the marker last in an HTML comment. A project set up before this shape keeps its own `SKILL.md` (setup never overwrites one): delete it and re-run `reviewflow setup` to get this version.

## Installation

`reviewflow setup` writes it for you when you pick the **orchestrated** review mode. By hand:

1. Copy this folder to your project:
   ```bash
   cp -r templates/en/review-orchestrated .claude/skills/review-code
   ```
2. Set the skill name in the `SKILL.md` frontmatter to `review-code`.
3. Fill the `<!-- CUSTOMIZE: -->` sections: written-rule files, architecture style, naming, test strategy, gate, threshold.
4. Enable the mode in `.claude/reviews/config.json`:
   ```json
   {
     "reviewSkill": "review-code",
     "review": { "mode": "orchestrated" }
   }
   ```

## Cost and time

| | `single` | `orchestrated` |
|--|----------|----------------|
| Sessions per review | 1 | 1 clerk + 4 lots + contradiction + arbiter |
| Typical duration | minutes | up to `review.orchestratedTimeoutMinutes` (45 by default) |
| Tokens | 1× | several times more — each lot re-reads the diff |
| Small diffs | — | reviewed alone by the clerk, same cost as `single` |
| Best for | everyday pull requests | risky or large changes, teams that want every finding argued |

## What the template already knows

- A lot is never launched without the diff in its brief.
- Duplicates are merged once, by one rule, before the contradiction.
- The arbiter rules in `path:line` order, cites a written rule for each decision, and keeps a charge as accused when in doubt.
- A neighbours' naming convention excuses a name only when no written rule decides.
- Severity is judged on the change as written, never on hypothetical future changes.

## See also

- [review-with-agents](../review-with-agents/) — single session, several audits
- [Orchestrated reviews guide](https://dgouron.github.io/review-flow/guide/review-skills#orchestrated-reviews-the-tribunal)
