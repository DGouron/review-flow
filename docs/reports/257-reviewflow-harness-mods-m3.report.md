# Report — Spec #257 ReviewFlow harness mods, session M3: `orchestration-pane`

Spec: `docs/specs/257-reviewflow-harness-mods.md` (status left `drafted`, as asked by the orchestrator).
Plan: `docs/plans/257-reviewflow-harness-mods.plan.md`, "How to add a mod".
Branch: `chore/257-reviewflow-mods-orchestration`, rebased on `master` after M1 (#505) was merged.

## Delivered

| Spec rule / scenario | Delivered by |
|----------------------|--------------|
| `orchestration-pane`: an Orchestration tab reading the lots table of a plan in `docs/plans/` | `.claude/mods/orchestration-pane/hooks/lotsTable.ts` (columns found by name: Spec, Lot, Base branch, Wave, in any order, among others) |
| each lot with its branch `*/<spec>-*`, its pull request and state from `gh`, its wave | `hooks/board.ts` (`pullOfLot`: open over merged over closed, newest first), `hooks/pulls.ts` (`gh pr list --state all --limit 100 --json …`) |
| what waits for the maintainer: pull requests to merge, in stack order | `toMergeOf` in `hooks/board.ts`: open, non-draft, `MERGEABLE`; ordered by depth in the stack (base on `master` or on no open lot's branch first), then wave, then spec |
| refreshed periodically | `hooks/register.tsx`: `gh` read on open, then every 2 minutes while the tab is open, never twice within 15 seconds; the plan file is read again with it; the timer stops when the tab closes |
| opens only on `/orchestration <plan>` or on a lot's branch | `/orchestration 244` or `/orchestration docs/plans/….plan.md`; at session start, `git rev-parse --abbrev-ref HEAD` — plans are read only when the branch is named `<kind>/<number>-…` |
| scenario "orchestration waiting" | `register.test.ts` › "lists the base of the stack first under To merge, its child after it" (`#503` lot 244, then `#504` lot 255 `after #503`) |
| scenario "orchestration scope" | `register.test.ts` › "on an unrelated branch, with no /orchestration typed, never opens the tab" (also asserts no `gh` run) |
| degrades cleanly | plan absent from the checkout, plan without lots table, `gh` not logged in, `gh` missing, a failed read after a good one (keeps the last list, says why) — each one a test |
| controls never act | the pull request number is a `Link` the surface opens; `ask` only `$.prompt.fill`s a check ending "Do not merge, push or comment."; a test asserts no `merge`/`push`/`comment`/`review`/`edit`/`close` argv is ever run |
| marketplace, README, rule | `marketplace.json` entry (description verbatim from `plugin.json`), README `### \`orchestration-pane\`` + install loop, row in the "Enforced by" table of `.claude/rules/claude-mods.md` |

Files:

- `.claude/mods/orchestration-pane/.claude-plugin/plugin.json`
- `.claude/mods/orchestration-pane/hooks/hooks.json`, `register.tsx`, `pane.tsx`
- `.claude/mods/orchestration-pane/hooks/lotsTable.ts`, `board.ts`, `pulls.ts`, `planChoice.ts` (pure)
- `.claude/mods/orchestration-pane/hooks/fixtures.ts` (fixture plan and `gh` JSON)
- `.claude/mods/orchestration-pane/hooks/lotsTable.test.ts`, `board.test.ts`, `pulls.test.ts`, `register.test.ts` (52 tests)
- `.claude/mods/orchestration-pane/types/index.d.ts` (`plan`, `pulls`, `isDismissed`)
- `.claude/mods/.claude-plugin/marketplace.json`, `.claude/mods/README.md`, `.claude/rules/claude-mods.md` (additive edits only)

## Verification

```
$ npx vitest --run src/tests/harness
 Test Files  1 passed (1)
      Tests  26 passed (26)          # engine checks ran on claude 2.1.330, orchestration-pane included

$ yarn verify
 Test Files  661 passed (661)
      Tests  5603 passed (5603)
Done in 31.36s.

$ claude plugin validate .claude/mods/orchestration-pane
  ❯ ./register.tsx gating hook with .catch: command.run{command=orchestration}
  ❯ ./register.tsx gating hook with .catch: ui.close{id=orchestration-pane}
✔ Validation passed

$ claude plugin test .claude/mods/orchestration-pane
 52 pass
 0 fail
Ran 52 tests across 4 files.

$ bash scripts/hooks/tests/run-tests.sh
  FAIL: allows with valid spec reference (expected exit 0, got 2)   # known macOS require-spec failure, fixed in PR #502
Total: 29 | Passed: 28 | Failed: 1
```

The mod also type-checks with the `tsconfig.json` of the 2.1.330 types header (`tsc -p`, exit 0).

## Decisions taken alone (product owner unreachable)

- **No branch watch mid-session.** The tab opens by itself only at session start (and on `/orchestration`
  alone). A `git checkout` during the session is not observed: it would need a `tool.call` hook on Bash
  for a small gain, and lot sessions run as subagents switch branches in their own worktree anyway.
- **`/orchestration` alone closes an open tab**, as `/robert-pane` and `/tdd-pane` do; closed, it opens
  again on the plan followed or the plan of the session's branch, else answers the usage.
- **No refresh button.** The orchestrator allowed controls that draft a prompt or open a URL only; a
  re-run of `/orchestration <plan>` reads `gh` again (within the 15-second throttle).
- **Children of a mergeable parent are listed under To merge** with `after #n`, rather than hidden:
  GitHub reports them mergeable into their base, and the order tells the maintainer what comes first.
- **`gh` reads the 100 newest pull requests**, which hold every live stack; an older lot's pull request
  shows as "no pull request".

## API surprises (Claude Code 2.1.330)

- The test kit cannot raise a person's `ui.close` (`$.ui.close` is not on the test's `ui` noun): closing is
  tested through `/orchestration` alone.
- A test hook that throws is skipped, so the call falls to "no implementation"; a command that cannot
  start is simulated with `{ deny }` on `process.run`.
- `Link` is an inline element: it goes inside a `Text`, not directly in a `Box`.
- `findAll({ type: 'Text' })` returns nested `Text`s as well, so some fragments show twice in the read
  text; the tests match substrings.
- `claude plugin validate` prints a plugin-directory warning (`ICON_MISSING`) and a "Hosts not declared"
  note; neither fails validation, and both apply to the M1 mods too.
