# review-with-agents

A code review skill that runs one sequential audit per agent configured for the project.

## Overview

- The audits are the `agents` of `.claude/reviews/config.json` (without `threads` and `report`); ReviewFlow hands them to the review as its **REVIEW AUDIT SCOPE**
- Each audit is tracked with `start_agent` / `complete_agent` under its exact `name`
- Audits run one after the other, never in parallel, to avoid memory spikes
- The verdict and grade come from the `record_verdict` MCP tool
- The report speaks as Robert, the team's senior dev: the decision first, the intent in two sentences, each finding folded as What → Why (sourced) → Fix → How to avoid it next time → Skill, the marker last in an HTML comment. A project set up before this shape keeps its own `SKILL.md` (setup never overwrites one): delete it and re-run `reviewflow setup` to get this version.

## Installation

`reviewflow setup` writes it for you with the **Backend**, **Frontend**, **Fullstack** or **Custom** preset, together with the matching `agents`. By hand:

1. Copy this folder to your project:
   ```bash
   cp -r templates/en/review-with-agents .claude/skills/my-review
   ```
2. Set the skill name in the `SKILL.md` frontmatter to `my-review`.
3. Customize the audits table in the `<!-- CUSTOMIZE: -->` section.
4. Configure the audits in `.claude/reviews/config.json`:
   ```json
   {
     "reviewSkill": "my-review",
     "agents": [
       { "name": "clean-architecture", "displayName": "Clean Archi" },
       { "name": "testing", "displayName": "Testing" },
       { "name": "code-quality", "displayName": "Code Quality" },
       { "name": "report", "displayName": "Rapport" }
     ]
   }
   ```

## Adding an audit

1. Add `{ "name": "<name>", "displayName": "<label>" }` to `agents`.
2. Add a row for `<name>` to the audits table of `SKILL.md`: what to check and its `dimension`.

## See Also

- [review-basic](../review-basic/) - Simpler single-pass template
- [review-orchestrated](../review-orchestrated/) - The tribunal: lots, contradiction, arbiter
- [Review skills guide](https://dgouron.github.io/review-flow/guide/review-skills)
