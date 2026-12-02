# Report — SPEC-257 ReviewFlow harness mods

Spec: `docs/specs/257-reviewflow-harness-mods.md` · Plan: `docs/plans/257-reviewflow-harness-mods.plan.md`

## M1 — marketplace, guard, install hint, `robert-pane`, `tdd-pane`

Branch `chore/257-reviewflow-mods`, base `master`. Spec status kept `drafted`: M2 and M3 remain.

### Outcome

- `reviewflow-mods` marketplace with two mods, both passing `claude plugin validate` and
  `claude plugin test` on Claude Code 2.1.330 (robert-pane 22 tests, tdd-pane 72 tests), and
  type-checking clean against the 2.1.330 types file.
- Guard `src/tests/harness/claudeMods.test.ts` in `yarn test:ci` (20 tests, about 3 s with the
  engine checks running).
- `SessionStart` install hint `scripts/hooks/mods-install-check.sh`, 6 new cases in
  `scripts/hooks/tests/run-tests.sh`.

### Files

Created:

- `.claude/mods/.claude-plugin/marketplace.json`, `.claude/mods/README.md`
- `.claude/mods/robert-pane/` — `plugin.json`, `hooks/{hooks.json,register.tsx,pane.tsx,explanation.ts,stop.ts,register.test.ts,stop.test.ts}`, `types/index.d.ts`
- `.claude/mods/tdd-pane/` — `plugin.json`, `hooks/{hooks.json,register.tsx,pane.tsx,cycle.ts,testRun.ts,present.ts,scene.ts,robert.ts,robertLines.ts}` + 6 test files, `types/index.d.ts`
- `.claude/rules/claude-mods.md`
- `src/tests/harness/claudeMods.test.ts`
- `scripts/hooks/mods-install-check.sh`

Modified: `.claude/settings.json` (SessionStart entry), `.github/workflows/ci.yml` (version pin),
`.gitignore` (engine-written `.claude-plugin/types/`), `CLAUDE.md`, `GEMINI.md`,
`.agents/rules/project-rules.md`, `docs/HARNESS-ONBOARDING.md`, `scripts/hooks/tests/run-tests.sh`.

### Scenario coverage

| Scenario | Covered by |
|----------|------------|
| install hint | `run-tests.sh` "names tdd-pane and the install commands", "never blocks when mods are missing" |
| guard: mod without `hooks/*.test.ts` | guard "carries a hooks test the engine runs" (checked by removing robert-pane's tests: fails naming `robert-pane`) |
| guard listing: marketplace lists a missing folder | guard "lists every mod folder, and nothing else" (checked by listing `overview`: fails) |
| tdd contradiction | tdd-pane `register.test.ts` "a passing yarn test:ci under RED is flagged" |
| robert explanation | robert-pane `register.test.ts` (title `Why stacked PRs` shown, tab opened once) |
| no Practicio leak | guard "names no other project, tracker or persona" |
| never gates, dev server, orchestration | M2 / M3 |

### Decisions and deviations

- **Version pin** in `.github/workflows/ci.yml`, job `test`, `env.CLAUDE_CODE_VERSION` (no
  repository-checks workflow here). CI does not install the Claude Code CLI, so CI skips the engine
  checks with their reason; they run locally when `claude --version` is 2.1.330. Conservative
  choice: no npm install of the CLI in CI. Installing it later is one step in `ci.yml`.
- **Phases**: RED, GREEN, REFACTOR, IDLE — the names of this repo's `tdd` skill. DISCOVERY dropped
  (the skill has no such phase); TPP kept (the skill uses it).
- **Decision notification** in `robert-pane` fires on a `🛑 STOP — <decision>` line. Nothing in
  this repo's skills writes that line yet; the `robert` skill (lot 255) should, or the
  notification stays silent.
- **`/panes`** observer hooks of the reference not ported: no ReviewFlow mod owns `/panes` yet.
- Mod files follow this repo's style (camelCase file names, semicolons, single quotes, no `as`).
- Install hint written in bash + python3 like `session-context.sh`, not in node like the reference.

### API notes for 2.1.330

- Every event, noun and element the reference mods use (written for 2.1.303) exists unchanged:
  the ports validated and passed their tests with no API change.
- `claude plugin validate --json` now reports `contents[].gatingHooks[]` with `hasCatch`; the guard
  reads that instead of matching note text.
- `turn.complete` is not reported as a gating hook; its `.catch` is kept anyway.
- `validate` prints an `ICON_MISSING` plugin-directory warning; it does not change the result.
