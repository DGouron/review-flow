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

`claude plugin install` takes one plugin at a time. This loop installs them all at user scope:

```bash
for mod in robert-pane tdd-pane orchestration-pane; do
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

## The mods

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
RED, GREEN, REFACTOR, and IDLE when the TDD work stops — through `mcp__tdd-pane__tdd_phase`, with
the armed test, its TPP transformation, what it contradicts, and the test list at milestones.

Real test runs seen through Bash — `vitest`, `yarn test`, `yarn test:ci`, `yarn verify`,
`yarn coverage` — confirm the phase or contradict it: a RED that passes proves nothing, a GREEN or
a REFACTOR that fails is not green yet. Each phase plays its scene (an arrow at a target, a
sprout, a hammer), Robert reacts in the pane, and the status line gives phase, cycle and test,
with a warning when the last run disagrees. `/tdd-pane` opens or closes the pane.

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
