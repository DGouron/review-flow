# Claude Mods Rule — A mod shows a rule, it never holds one

**Applies to every mod under `.claude/mods/`** — every pane, band, status line, toast and hook
written against Claude Code's plugin hooks API — and to every agent or skill that writes one or
relies on one.

Mods are the **visibility layer** of the harness. They show what the SDD pipeline, the TDD cycle,
the gates and an orchestrated migration are doing, while they do it. They are not where any of it
is enforced.

## Why

A mod is installed by one person, at user scope, on one machine. A contributor who never installed
it, CI, an Antigravity or Gemini session, a Claude Code build the mod fails to load on: none of
them runs it. And a hook that fails is **skipped** by design of the engine — the chain goes on
without it, and the session says so once, in a dim line.

A rule that lives only in a mod holds for one person, on a good day. It is worse than no rule,
because it reads as enforced: its author sees it hold every time, nobody else ever sees it fail.

## What a mod may do

1. **Observe after `next(e)`.** A hook reads what the engine settled, then returns it unchanged.
2. **Draw** — a pane, a band, a status line, a toast — from what it observed.
3. **Answer its own command or tool** — `/tdd-pane`, `mcp__tdd-pane__tdd_phase`.
4. **Act when its own control is pressed** — a `start` button launching a stopped server. The
   action runs only on that press, and the mod still shows what came of it.

A mod never refuses or rewrites a tool call, a prompt or a command it does not own. If a rule
needs a refusal, the refusal goes in a settings hook (`scripts/hooks/`), a script or a test, and
the mod may show it.

Every hook at a gating site carries a `.catch`. An observing hook's is
`.catch(($, e, next) => next(e))`, so a mod that throws passes the event on untouched. Only a hook
answering the mod's own tool may refuse in its `.catch`. A `tool.call` hook does no heavy work
before `next(e)`.

Every rule a mod shows is enforced elsewhere and stays enforced with all mods uninstalled:

| Mod | Shows | Enforced by |
|-----|-------|-------------|
| `tdd-pane` | the announced phase against real runs | the `tdd` skill, `pre-commit-gate.sh`, coverage thresholds |
| `robert-pane` | explanations, decisions waiting | nothing to enforce: it only displays |
| `gate-lights` | the verdict of each gate and of manual checks | the settings hooks in `.claude/settings.json` (`scripts/hooks/*.sh`), `yarn verify` in the pre-commit gate and CI |
| `overview` | branch, task, skill, spec files and status, issue or pull request | the SDD skills, `verify-spec-updated.sh`, `docs/feature-tracker.md` kept by hand |
| `dev-servers` | whether the server and the dashboard answer | nothing to enforce: it only displays, and starts the server on its own button |
| `orchestration-pane` | the lots of a plan, their pull requests, what waits for a merge | nothing to enforce: it only displays; its controls draft a prompt or open a link, and merging stays the maintainer's, on GitHub |

## Where they live

`.claude/mods/<mod>/`, one folder per mod, named after the mod:

- `.claude-plugin/plugin.json` — `name`, `version`, `description`, and `types` when it keeps state;
- `hooks/hooks.json` — `{ "modules": ["./register.tsx"] }`;
- `hooks/register.tsx` — exports `register`;
- `hooks/*.test.ts` — at least one, run by `claude plugin test`;
- `types/index.d.ts` — every `$.state` key the mod keeps, under `interface PluginState`.

`.claude/mods/` is a marketplace, `reviewflow-mods`, listed in
`.claude/mods/.claude-plugin/marketplace.json`. A new mod joins that manifest in the same change,
with the description of its own `plugin.json`, and gets a heading in `.claude/mods/README.md`.
Install and reload are in that README. Text is in English, and nothing in the folder names
another project, tracker or persona.

The mods sit outside `src/`: `tsc`, `oxlint`, `oxfmt` and the Vitest `include` do not read them.
The engine type-checks and tests them (`claude plugin validate`, `claude plugin test`).

## The API is early access

The hooks API is the one Claude Code **2.1.330** ships, and it is early access: names and shapes
may change from one build to the next. The truth is the types file of that build,
`plugin-authoring/types/claude-code.d.ts` from the bundled `plugin-authoring` skill. Grep the event
or the noun a mod uses and read its declaration. Do not trust a memory of the API, or a mod written
against another build.

The pinned version lives in one place: `CLAUDE_CODE_VERSION` in `.github/workflows/ci.yml`. Bumping
it is a change to the mods, made with the mods: run every mod's tests on the new build in the same
change.

## What holds it

`src/tests/harness/claudeMods.test.ts`, run by `yarn test:ci` (so by `yarn verify`, the
pre-commit gate and CI). It asserts that the marketplace lists exactly the mod folders, each under
its own name and description, that the README names each one, that every mod has its manifest, its
hooks module and a test, that every state key a mod names is declared in its types contract, and
that nothing in `.claude/mods/` names another project.

When the `claude` on `PATH` is the pinned version, it also runs the engine's own checks on each
mod: `claude plugin validate`, refusing a gating hook without `.catch`, and `claude plugin test`.
Otherwise it skips them and says why. CI does not install the CLI, so there the engine checks are
skipped: run them locally before a mod change lands.

`scripts/hooks/mods-install-check.sh`, a `SessionStart` hook, names the `reviewflow-mods` mods a
session lacks and gives the install commands. It never blocks.

The guard cannot see whether a rule a mod shows is enforced anywhere else. Only a reviewer can.
That is what this rule is for.
