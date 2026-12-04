# Make the ReviewFlow harness visible with Claude Code mods

## Status: implemented

## Context

The ReviewFlow harness (SDD pipeline, TDD cycle, hooks used as gates, the lots of an orchestrated migration) works out of sight: a developer only learns a gate ran when it blocks, only sees the TDD phase when the model says it, and follows the migration lots in an external page. The practivizio repository solved this with a marketplace of Claude Code mods (`/Users/dgouron/Projets/practivizio-app/.claude/mods/`, rule `.claude/rules/claude-mods.md`): panes, bands and status lines that show what the harness does while it does it. Those mods are installed at user scope on the maintainer's machine, so they already run in ReviewFlow sessions, but they watch Practicio ports, gates, workflows and Asana, and speak as Dave. ReviewFlow gets its own marketplace, adapted to this repository, with Robert (the persona of spec 255) in place of Dave.

## Rules

### Marketplace

- `.claude/mods/` is a marketplace named `reviewflow-mods`, described in `.claude/mods/.claude-plugin/marketplace.json`
- each mod lives in `.claude/mods/<mod>/` with `.claude-plugin/plugin.json`, `hooks/hooks.json`, `hooks/register.tsx`, at least one `hooks/*.test.ts`, and `types/index.d.ts` when it keeps state
- `.claude/mods/README.md` explains what each mod shows, how to add the marketplace from the main checkout and install each mod at user scope, and how to reload after a change
- the marketplace ships six mods: `robert-pane`, `tdd-pane`, `gate-lights`, `overview`, `dev-servers`, `orchestration-pane`
- the mods are written against the hooks API of the installed Claude Code build (2.1.330); the bundled `plugin-authoring` skill and its types file are the reference
- text is in English; nothing names Practicio, Asana, Dave, `chantier` or `practicio-*` workflows

### A mod shows a rule, it never holds one

- `.claude/rules/claude-mods.md` states that mods are the visibility layer: a mod observes after the engine settled, draws, answers its own command or tool, and acts only on its own control
- a mod never refuses or rewrites a tool call, prompt or command it does not own; every hook at a gating site carries a `.catch` that passes the event on
- every rule a mod shows is enforced elsewhere (a settings hook, a script, a test) and stays enforced with all mods uninstalled

### Guard

- a test run by `yarn test:ci` asserts that the marketplace lists exactly the mod folders with their own names and descriptions, that the README names each mod, that every mod has its manifest, hooks module and a test, and that every state key a mod uses is declared in its types
- when the `claude` CLI on `PATH` matches the pinned version, the test also runs `claude plugin validate` and `claude plugin test` on each mod; otherwise it skips them and says why
- a `SessionStart` hook names the `reviewflow-mods` mods that are not installed, so the session offers the install commands; it never blocks the session

### The mods

- `robert-pane`: a Robert tab where the model posts an explanation through its own tool (title, markdown body, source); the latest shown in full, a short history for the session; a native notification when a turn ends waiting on a decision
- `tdd-pane`: the model announces RED, GREEN, REFACTOR through its own tool; real `vitest` / `yarn test` runs confirm or contradict the announced phase; a status line gives phase, cycle and test; Robert reacts in the pane
- `gate-lights`: lights for the ReviewFlow gates read from the settings hooks that run them (`no-barrel-exports`, `enforce-dependency-rule`, `enforce-gateway-port-purity`, `enforce-presenter-class`, `protect-main-branch`, `pre-commit-gate`, `verify-spec-updated`, `protect-main-push`, `require-spec`) and from manual `yarn verify` / `yarn lint` / `yarn typecheck` runs; a toast with the verdict and duration; it never blocks
- `overview`: a folded-by-default panel with branch, worktree and model, the request that opened the task, the active ReviewFlow skill (`implement-feature`, `refactor-feature`, `product-manager`, `tdd`, `commit`, …) and its spec, plan and report files, the spec status in `docs/feature-tracker.md`, and the GitHub issue or pull request the session names
- `dev-servers`: a band saying whether the ReviewFlow server answers on its configured port (default 3000) and whether `/dashboard/` is served; a stopped server has a `start` button that runs `yarn dev` detached with its output in `.logs/reviewflow.log`; an `open` link to the dashboard once it answers; the band appears only in this repository
- `orchestration-pane`: an Orchestration tab for sessions that orchestrate several lots (one session per lot, stacked pull requests). It reads the lots table of an orchestration plan in `docs/plans/` (columns Spec, Lot, Base branch, Wave — today `docs/plans/244-frontend-clean-architecture-migration.plan.md`), shows each lot with its branch (`*/<spec>-*`), its pull request and state read from `gh`, its wave, and what waits for the maintainer (pull requests to merge, in stack order); refreshed periodically; it opens only on its command (`/orchestration <plan>`) or when the session works on a branch of a listed lot

## Scenarios

- install hint: {session starts in ReviewFlow, `tdd-pane@reviewflow-mods` not installed} → SessionStart context names `tdd-pane` + install commands + session not blocked
- guard: {a mod folder added without a `hooks/*.test.ts`} → `yarn test:ci` fails naming that mod
- guard listing: {marketplace lists `overview` but the folder is missing} → `yarn test:ci` fails
- never gates: {`gate-lights` throws while observing `pre-commit-gate`} → the commit verdict is the hook's own verdict
- tdd contradiction: {model announced RED, `yarn test:ci` passes} → pane shows the contradiction
- robert explanation: {model calls the robert-pane tool with title `Why stacked PRs`} → Robert tab opens on that explanation
- dev server down: {nothing answers on port 3000, user presses `start`} → `yarn dev` detached + band shows starting + log path after 3 minutes without answer
- orchestration waiting: {plan 244 open, PR of lot 244 open and mergeable, lot 255 PR based on it} → Orchestration tab shows 244 first under "To merge"
- orchestration scope: {session on an unrelated branch, no `/orchestration` typed} → Orchestration tab does not open
- no Practicio leak: {search `practicio`, `Asana`, `Dave`, `chantier` in `.claude/mods/`} → 0 match
