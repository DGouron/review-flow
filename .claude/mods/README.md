# ReviewFlow mods

Mods for Claude Code: panes, bands, status lines and toasts that show what the ReviewFlow harness
does while it does it — the TDD cycle, an explanation worth keeping in view, the gates, the lots of
an orchestrated migration.

They are the **visibility layer**, nothing more. A mod never holds a rule alone: every rule a mod
shows is enforced elsewhere — a settings hook in `scripts/hooks/`, a test, a review — and stays
enforced with every mod uninstalled. The rule that says so is
[`.claude/rules/claude-mods.md`](../rules/claude-mods.md).

This folder is a marketplace, `reviewflow-mods`, described in
[`.claude-plugin/marketplace.json`](./.claude-plugin/marketplace.json). The mods are written
against the hooks API of Claude Code **2.1.330** (pinned as `CLAUDE_CODE_VERSION` in
`.github/workflows/ci.yml`).

## Install

A session opened in this repository without the mods says so when it starts: the `SessionStart`
hook `scripts/hooks/mods-install-check.sh` names the missing ones and the model offers the
commands before the first task. It never blocks the session.

Add the marketplace **once, from your main checkout**, not from a worktree: a worktree gets
removed, and the marketplace with it.

```bash
claude plugin marketplace add ./.claude/mods
```

### Every mod at once

`claude plugin install` takes one plugin at a time. This loop installs them all at user scope,
`overview` first so that it docks under the tabs of the others (see [`overview`](#overview)):

```bash
for mod in overview robert-pane tdd-pane gate-lights dev-servers orchestration-pane; do
  claude plugin install "$mod@reviewflow-mods" --scope user
done
```

### One mod

```bash
claude plugin install tdd-pane@reviewflow-mods --scope user
```

Or, in a session, type `/plugin install`, pick `reviewflow-mods`, the mod, then the user scope.

Keep the `user` scope. The `project` scope writes the install into this repository's
`.claude/settings.json`, which would install the mod for every contributor who opens the project.

## Reload after a change

The marketplace is a folder: an installed mod is read **from this folder**, never from a copy.
After a pull or a change to a mod, type in the session:

```
/reload-plugins
```

No reinstall, no version bump. `claude plugin list` shows the folder a mod is read from
(`Read from:`).

## Open every tab at once

`/panes`, a command of `overview`, opens the harness tabs at once: Robert and TDD, the Overview
docked under each. Each installed mod opens its own; a mod that is not installed is not missed.
Nothing opens by itself when a session starts: type `/panes` when you want them.

## The mods

### `overview`

An "Overview" block docked at the bottom of every tab, on a third of its height. It has no tab of
its own, and it is **folded by default** to its title line: `/overview`, a click on "▸ Overview",
or the `o` key while the pane has the keyboard unfolds it.

Unfolded, it shows the branch, the worktree and the model of the session, then what is being done:

- the request that opened the task — the person's own words, not what they pasted, and not the
  short answers that follow ("ok", "go on");
- the active ReviewFlow skill, typed (`/implement-feature`) or called by the model — any skill
  shipped in `.claude/skills/`: `implement-feature`, `refactor-feature`, `product-manager`, `tdd`,
  `commit`…;
- the spec the session works on — the last `docs/specs/`, `docs/plans/` or `docs/reports/` file
  named in a prompt, a skill's arguments or a file the main loop reads or edits — with its status
  in `docs/feature-tracker.md`, and its plan and report, marked "none yet" until they exist;
- the GitHub issue or pull request the session names — the first `github.com/…/issues/…` or
  `…/pull/…` link of a prompt or an answer — kept per branch from one session to the next, except
  on `master`, where one branch carries many tasks.

The branch and the spec files are read again at the end of every turn. It shows only in this
repository, even installed at user scope.

It docks only under the tabs of the mods installed **after** it. Claude Code chains the mods in
the order of `enabledPlugins` (`~/.claude/settings.json`), first to last; a mod placed before it
draws its tab without handing it on. The install loop above puts it first; on an existing install,
move its line first in `enabledPlugins`.

### `robert-pane`

A "Robert" tab where Robert — the harness persona, a nod to Robert C. Martin — explains things
while the conversation goes on. The model posts an explanation through its own tool,
`mcp__robert-pane__robert_explain`: a title, a markdown body, and a source tag (`implement-feature`,
`tdd`, `review`…, `explanation` by default). The conversation still prints it: the tab doubles it,
it never replaces it.

The latest explanation is shown in full. The previous ones, eight at most for the session, are
listed below it; pressing one shows it again. The tab opens by itself on the first explanation.
`/robert-pane` opens or closes it, and closed that way it stays closed until the next command.

When a turn ends on a decision handed back to you — a line `🛑 STOP — <decision>` — a native
notification says "Robert is waiting on your call" and names the decision, for whoever is looking
elsewhere. A subagent's STOP is left to its caller.

### `tdd-pane`

A "TDD · Robert" pane that follows the cycle of the `tdd` skill. The model announces each phase —
RED, SUPER GREEN, REFINING, DISCOVERY (the cycle closes on what it taught the test list), and IDLE
when the TDD work stops — through `mcp__tdd-pane__tdd_phase`, with the armed test, its TPP
transformation, what it contradicts, and the test list at milestones.

Real test runs seen through Bash — `vitest`, `yarn test`, `yarn test:ci`, `yarn verify`,
`yarn coverage` — confirm the phase or contradict it: a RED that passes proves nothing, a SUPER
GREEN or a REFINING that fails is not green yet. Each phase plays its scene (an arrow at a target,
a sprout, a hammer, a compass), Robert reacts in the pane, and the status line gives phase, cycle and test,
with a warning when the last run disagrees. `/tdd-pane` opens or closes the pane.

### `gate-lights`

A status line of lights for the ReviewFlow gates, read from the settings hooks of
`.claude/settings.json` that run them, beneath every mod:

- `edit` — `no-barrel-exports`, `enforce-dependency-rule`, `enforce-gateway-port-purity`,
  `enforce-presenter-class`, on every Write and Edit;
- `commit` — `protect-main-branch`, `pre-commit-gate`, `verify-spec-updated`, on `git commit`;
- `push` — `protect-main-push`, on `git push`;
- `agent` — `require-spec`, on every agent launch;
- `verify`, `lint`, `typecheck` — the last `yarn verify`, `yarn lint` or `yarn typecheck` run
  through Bash.

A site is ✓ when every gate of it let the call through, ✗ when one blocked, `–` when it cannot
tell: never run, blocked by another hook, or run as long as its slowest timeout (a settings hook
that times out lets the call through, which is no pass). The gate that blocked is read from the
words its script prints; a rewording there greys a light out, never greens it.

A toast gives each verdict and how long the gates ran — `Commit gates passed in 42s`,
`Commit gate blocked in 1m05s — pre-commit-gate`, `yarn verify failed in 58s`. A clean edit
toasts nothing. The mod reads the verdict once the gates settled and hands it on untouched; it
never blocks, and a failure of its own lets the call through.

### `dev-servers`

A band above the prompt that says whether the ReviewFlow server answers, probed every five
seconds: `● server` once `/health` answers, `● dashboard` once `/dashboard/` is served, and an
`open ↗` link to the dashboard then. The port is the server's own: `server.port` of the config it
reads — `CONFIG_PATH`, else `config.json` in this checkout, else the user config directory
(`~/Library/Application Support/reviewflow/` on macOS, `~/.config/reviewflow/` elsewhere) — and
3000 without one.

A stopped server has a `start` button: the mod runs `yarn dev` in the background, detached from
the session, its output in `.logs/reviewflow.log` (ignored by git). A server that does not answer
three minutes after its start points at that log. Nothing starts unless the button is pressed. The
band shows only in this repository.

### `orchestration-pane`

An "Orchestration" tab for the sessions that run a migration as lots — one session per lot, stacked
pull requests. It reads the lots table of a plan in `docs/plans/` (columns `Spec`, `Lot`,
`Base branch`, `Wave`, in any order, among others; today
`docs/plans/244-frontend-clean-architecture-migration.plan.md`) and pairs each lot with its pull
request, found by its branch `<kind>/<spec>-<slug>` in `gh pr list`: wave, branch, number and
where it stands (mergeable, conflicts, draft, merged, closed). **To merge** lists the open, ready,
mergeable pull requests in stack order: those based on `master` or on no open lot's branch first,
then the ones stacked on them, each saying `after #n`.

It opens on `/orchestration <plan>` — a spec number (`244`) or a path — or by itself when the
session starts on the branch of a listed lot; on any other branch it never opens unasked.
`/orchestration` alone closes it, or opens it again on the plan followed or the branch's plan.
`gh` is read when the tab opens, then every two minutes while it stays open, never twice within
fifteen seconds; the plan file is read again with it. A plan missing from the checkout, a plan
without a lots table, a `gh` missing or not logged in: the tab says so and shows what it can.

Its controls never merge, push or comment: a pull request number is a link the surface opens, and
`ask` drafts in the prompt a check of that pull request before you merge it.

## Checks

`src/tests/harness/claudeMods.test.ts`, part of `yarn test:ci`, holds the marketplace against the
folders, the README and each mod's files and state contract, and checks that nothing here names
another project. When the `claude` on your `PATH` is the pinned version, it also runs
`claude plugin validate` and `claude plugin test` on every mod; otherwise it skips them and says why.

One mod, while working on it:

```bash
claude plugin validate .claude/mods/<mod>
claude plugin test .claude/mods/<mod>
```

## Add a mod

1. Create `.claude/mods/<mod>/` with `.claude-plugin/plugin.json` (`name`, `version`,
   `description`, and `types` when it keeps state), `hooks/hooks.json`
   (`{ "modules": ["./register.tsx"] }`), `hooks/register.tsx`, at least one `hooks/*.test.ts`,
   and `types/index.d.ts` declaring every `$.state` key under `interface PluginState`.
2. Add it to `.claude-plugin/marketplace.json` with the description of its own `plugin.json`.
3. Give it a `### \`<mod>\`` heading below, and add it to the install loop above.
4. Run `yarn test:ci`, then `claude plugin validate` and `claude plugin test` on the folder.
