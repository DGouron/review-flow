# followup-basic

A follow-up review skill template for verifying fixes.

## Overview

Second-pass review: it checks that the issues of the previous review were addressed, resolves the threads that are truly fixed, and rules what still stands through `record_verdict`.

## Key Features

- Threads read with the `get_threads` MCP tool (finding + the author's replies)
- Replies and resolutions with `add_action` (`THREAD_REPLY`, `THREAD_RESOLVE`)
- Fixed threads ruled `withdrawn`, open ones `maintained`, new issues added
- Concise report posted with `add_action` (`POST_COMMENT`)
- The report speaks as Robert, the team's senior dev: the decision first, the intent in two sentences, each finding folded as What → Why (sourced) → Fix → How to avoid it next time → Skill, the marker last in an HTML comment. A project set up before this shape keeps its own `SKILL.md` (setup never overwrites one): delete it and re-run `reviewflow setup` to get this version.

## Installation

`reviewflow setup` writes it as `review-followup`. By hand:

1. Copy this folder to your project:
   ```bash
   cp -r templates/en/followup-basic .claude/skills/my-followup
   ```
2. Set the skill name in the `SKILL.md` frontmatter to `my-followup`.
3. Configure in `.claude/reviews/config.json`:
   ```json
   {
     "reviewSkill": "my-review",
     "reviewFollowupSkill": "my-followup"
   }
   ```

## Workflow

1. **Context** (`context`): read open threads and the new diff
2. **Verify** (`verify`): check each previous issue
3. **Scan** (`scan`): look for new issues
4. **Threads** (`threads`): reply, resolve the fixed ones
5. **Report** (`report`): `record_verdict`, then the report ending with its marker
6. **Publish**: post the report

The names in parentheses are the default follow-up agents the dashboard tracks.

## See Also

- [review-basic](../review-basic/) - Initial review template
- [MCP tools](https://dgouron.github.io/review-flow/reference/mcp-tools)
