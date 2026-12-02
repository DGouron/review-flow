# Report — SPEC-257 ReviewFlow harness mods, M2

Spec: `docs/specs/257-reviewflow-harness-mods.md` · Plan: `docs/plans/257-reviewflow-harness-mods.plan.md`
· M1: `docs/reports/257-reviewflow-harness-mods.report.md`

## M2 — `gate-lights`, `overview`, `dev-servers`

Branch `chore/257-reviewflow-mods-gates-overview`, rebased on `master` once M1 (#505) was merged.
Spec status kept `drafted` and `docs/feature-tracker.md` untouched: M3 remains.

### Outcome

- Three mods added to `reviewflow-mods`, each passing `claude plugin validate` (every gating hook
  guarded by a `.catch`) and `claude plugin test` on Claude Code 2.1.330: `gate-lights` 31 tests,
  `overview` 29 tests, `dev-servers` 20 tests, all type-checking clean against the 2.1.330 types.
- `robert-pane` and `tdd-pane` open their tab on `/panes`, the command `overview` owns: one
  observing `command.run { command: 'panes' }` hook each, 2 tests each (24 and 74 tests now).
- Guard `src/tests/harness/claudeMods.test.ts`: 38 tests, engine checks running on all five mods.

### Files

Created:

- `.claude/mods/gate-lights/` — `plugin.json`, `hooks/{hooks.json,register.tsx,gates.ts,present.ts,gates.test.ts,register.test.ts}`, `types/index.d.ts`
- `.claude/mods/overview/` — `plugin.json`, `hooks/{hooks.json,register.tsx,pane.tsx,trail.ts,workspace.ts,trail.test.ts,register.test.tsx}`, `types/index.d.ts`
- `.claude/mods/dev-servers/` — `plugin.json`, `hooks/{hooks.json,register.tsx,server.ts,server.test.ts,register.test.tsx}`, `types/index.d.ts`
- `docs/reports/257-reviewflow-harness-mods-m2.report.md`

Modified: `.claude/mods/.claude-plugin/marketplace.json` (three entries, `overview` listed first),
`.claude/mods/README.md` (install loop, "Open every tab at once", three headings),
`.claude/rules/claude-mods.md` ("Enforced by" rows), `.gitignore` (`.logs/`),
`.claude/mods/{robert-pane,tdd-pane}/hooks/{register.tsx,register.test.ts}` (`/panes`).

### Scenario coverage

| Scenario | Covered by |
|----------|------------|
| never gates | gate-lights `register.test.ts` "keeps pre-commit-gate's block when the mod itself throws", "lets the commit through when the mod itself throws", "hands the gate verdict on untouched" |
| dev server down | dev-servers `register.test.tsx` "runs yarn dev in the background, its output in .logs/reviewflow.log" (detached, band says starting), "points at the log after three minutes without an answer" |
| no Practicio leak | guard "names no other project, tracker or persona" over the three new folders |

### Decisions and deviations

- **gate-lights reads `classic.PreToolUse`**, the event the settings hooks run under: every
  ReviewFlow gate is a PreToolUse hook (the reference read PostToolUse and Stop). The settings
  `if: Bash(git commit *)` / `Bash(git push *)` are mirrored by splitting the command on `&&`,
  `||`, `;`, `|`. The blocking gate is named from the words its script prints; any other block
  greys the site out ("blocked by another hook").
- **Timeouts**: the gates of a site run side by side, so the mod can only tell a timeout at site
  level: a call that lasted the site's longest timeout (120 s for `commit`) greys every gate of
  it. Blind spot accepted: a 5 s gate hanging while `pre-commit-gate` runs longer reads as passed.
- **Toasts**: every commit, push and agent verdict, every block, every manual check; a clean edit
  toasts nothing (it happens too often). A compound command running several checks that fails
  greys them rather than blaming one.
- **overview owns `/panes`** and does **not** run it at session start (the reference did, in its
  own checkout). Opening tabs unasked is the more intrusive choice; the person types `/panes`.
- **overview is active only in this repository**, like `dev-servers`: the reference docked under
  every tab of every project. Its commands are registered only here.
- **overview dropped** the resume-wip summary, the Asana ticket and its "create the ticket"
  button, and the reference's running-step spinner (not in the spec). The ticket became the GitHub
  issue or pull request link, kept per branch except on `master` / `main`.
- **Spec trail**: the spec is the last `docs/specs|plans|reports/<slug>…md` named in a prompt, a
  skill's arguments or a file the main loop reads, edits or writes, kept only when
  `docs/specs/<slug>.md` exists (a plan named after a stage of a spec is ignored). It is not
  inferred from the branch name: `feat/<n>-…` branches carry issue numbers as often as spec
  numbers. Status read from the tracker row linking `specs/<slug>.md`; "not in the feature
  tracker" otherwise (spec 257 itself is not listed yet).
- **Skill**: any skill shipped in `.claude/skills/<name>/SKILL.md`, typed or called.
- **dev-servers port**: resolved as the server resolves its config (`configLoader.ts`
  `resolveConfigPath`): `CONFIG_PATH`, `<checkout>/config.json`, then the user config directory
  (`XDG_CONFIG_HOME`, macOS `~/Library/Application Support/reviewflow`, else `~/.config/reviewflow`),
  default 3000. The hooks API has no home directory, so the mod reads `CONFIG_PATH`,
  `XDG_CONFIG_HOME` and `HOME` once through `sh -c printf`. On the maintainer's machine this gives
  3847, not 3000. Server up = `/health` answers; dashboard served = `/dashboard/` answers `ok`.
- **`open ↗` is a `Link`** (as the spec says), not a button running `open`/`xdg-open`.
- **Marketplace order**: `overview` listed first, so the install loop and the install hint install
  it first and it docks under the other tabs (`enabledPlugins` order).

### API surprises (Claude Code 2.1.330)

- `classic.PreToolUse`'s `e` is the `tool.call` envelope (`e.tool`, `e.command`), not the settings
  hook stdin; a deny resolves `{ deny: <stderr> }`. In tests `$.tool.call` raises it beneath the
  plugin's hooks and above the test's, and a deny makes the call resolve `{ isError, text }`.
- A failing Bash run reaches a `tool.call` hook as `{ isError: true }`; that is how manual checks
  are read.
- `claude plugin validate` treats `command.run { command: 'panes' }` as a gating hook (it calls
  `next`), so the owner's hook needs a `.catch` even though it answers its own command.
- The guard's state-contract check needs the plugin name quoted in `PluginState` (`'overview'`).
- `AbovePrompt` props now require `isCollapsed` in test mounts.

### Verification

- `npx vitest --run src/tests/harness`: 38 passed, engine checks included.
- `yarn verify`: typecheck, lint, format and 5615 tests passed. This worktree had no
  `node_modules`; the run used the main checkout's (same `package.json` and `yarn.lock`), linked
  into the ignored `node_modules/` folder.
- `bash scripts/hooks/tests/run-tests.sh`: 28/29, the one failure being the known `require-spec`
  macOS case (fixed in PR #502).

### Follow-ups (not done)

- The reference `overview` from the other marketplace, installed at user scope on the
  maintainer's machine, also registers `/overview` and `/panes` and docks under every tab in every
  project: with both installed, a ReviewFlow tab carries two overviews. Disable the other one in
  ReviewFlow sessions or accept it.
- A drift check between the block words in `gate-lights/hooks/gates.ts` and the scripts in
  `scripts/hooks/` would turn a silent greying into a failing test.
