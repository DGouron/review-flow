# Plan — Spec #257 ReviewFlow harness mods

Spec: `docs/specs/257-reviewflow-harness-mods.md` (status stays `drafted` until M3 lands).
Reference implementation (read-only): `practivizio-app/.claude/mods/` and `.claude/rules/claude-mods.md`.
API: Claude Code **2.1.330** hooks API, early access — the bundled `plugin-authoring` types file is the truth.

## Split

Three sessions, stacked pull requests on one branch line:

| Session | Branch | Base | Scope |
|---------|--------|------|-------|
| M1 | `chore/257-reviewflow-mods` | `master` | marketplace skeleton, rule, guard, install hint, `robert-pane`, `tdd-pane` |
| M2 | stacked on M1 | `chore/257-reviewflow-mods` | `gate-lights`, `overview`, `dev-servers` |
| M3 | stacked on M2 | M2 branch | `orchestration-pane`, spec status → `implemented` |

Each session adds its mods, keeps `yarn verify` and the guard green, and appends its section to
`docs/reports/257-reviewflow-harness-mods.report.md`.

## M1 — done in this branch

| Spec rule | Delivered by |
|-----------|--------------|
| `.claude/mods/` is the `reviewflow-mods` marketplace | `.claude/mods/.claude-plugin/marketplace.json` |
| each mod has manifest, hooks.json, register.tsx, a test, types | `robert-pane/`, `tdd-pane/` |
| README: what each mod shows, install, reload | `.claude/mods/README.md` |
| a mod shows a rule, never holds one | `.claude/rules/claude-mods.md`, referenced in `CLAUDE.md`, `GEMINI.md`, `.agents/rules/project-rules.md`, `docs/HARNESS-ONBOARDING.md` |
| guard in `yarn test:ci` | `src/tests/harness/claudeMods.test.ts` |
| engine checks only on the pinned CLI, else skip with reason | same file; pin `CLAUDE_CODE_VERSION` in `.github/workflows/ci.yml` (job `test`) |
| `SessionStart` names missing mods, never blocks | `scripts/hooks/mods-install-check.sh`, wired in `.claude/settings.json`, tested in `scripts/hooks/tests/run-tests.sh` |
| no Practicio leak | guard test "names no other project, tracker or persona" |

Tooling exclusions: none needed. `tsc` includes `src/**`, `oxlint`/`oxfmt` run on `src`, Vitest
includes `src/tests/**/*.test.ts`; `.claude/mods/` sits outside all four. Mods are type-checked
and tested by the engine (`claude plugin validate`, `claude plugin test`).

## How to add a mod (M2, M3)

1. `.claude/mods/<mod>/.claude-plugin/plugin.json` — `name` = folder, `version` semver,
   `description`, `"types": "./types/index.d.ts"` when it keeps state.
2. `.claude/mods/<mod>/hooks/hooks.json` — `{ "modules": ["./register.tsx"] }`;
   `hooks/register.tsx` exporting `register`; at least one `hooks/*.test.ts`.
3. `.claude/mods/<mod>/types/index.d.ts` — every `{ plugin: '<mod>', key }` atom declared under
   `declare module 'claude-code' { interface PluginState { '<mod>': { ... } } }`.
4. Append `{ name, source: "./<mod>", description }` to `marketplace.json`, the description copied
   verbatim from `plugin.json`.
5. `.claude/mods/README.md`: a `### \`<mod>\`` heading under "The mods", and the mod in the install loop.
6. Add the mod to the "Enforced by" table of `.claude/rules/claude-mods.md`.
7. Every gating hook (`tool.call`, `prompt.submit`, `command.run` not owned, `ui.close`…) ends in
   `.catch(($, e, next) => next(e))`. English text only; no other project's names (the guard greps).
8. `npx vitest --run src/tests/harness` then `yarn verify`; the guard runs `claude plugin validate`
   and `claude plugin test` on every mod when `claude --version` is 2.1.330.

Notes for M2: `robert-pane` and `tdd-pane` do not answer a `/panes` command; if `overview` adds
one, add an observing `command.run { command: 'panes' }` hook to each pane mod in the same change.
`dev-servers` writes `.logs/reviewflow.log`: `*.log` is already ignored, but add `.logs/` to
`.gitignore` with it.
