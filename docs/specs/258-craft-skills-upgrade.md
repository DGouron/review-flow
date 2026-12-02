# Upgrade the craft skills from the practivizio harness

## Status: implemented

## Context

The practivizio harness (`/Users/dgouron/Projets/practivizio-app/.claude/skills/`) has grown much richer craft skills than ReviewFlow: its TDD skill drives a RED → SUPER GREEN → REFINING cycle with the Transformation Priority Premise, a test list of unordered candidates, the contradiction each test creates, a discovery step after each green, an autonomous mode that runs to the pull request, and it reports each phase to the TDD pane. Its refactoring skills separate the refactoring gesture (which named move, on which signal, without breaking green) from the refactoring campaign (an agent loop that ends by itself), and its clean code, SOLID, TypeScript, naming audit and mutation testing skills go further than ReviewFlow's. The product owner wants these brought into ReviewFlow, adapted like lot 255 adapted the frontend rules: English, nothing Practicio-specific, ReviewFlow's conventions, and Robert as the persona.

## Rules

### Skills brought in

- `tdd` is replaced by the practivizio TDD skill, adapted; it keeps the ReviewFlow test strategy as the source of tools and locations per layer (backend `CLAUDE.md` + `.claude/rules/coding-standards.md`, frontend `.claude/rules/frontend-testing-strategy.md`)
- `tdd` keeps the practivizio cycle as is: RED → SUPER GREEN → REFINING, closed by a mandatory DISCOVERY step after each green; only what ReviewFlow requires is adapted (English, test strategy, builders, paths, skill names, Robert)
- the TDD skill announces its phases to the TDD pane through `mcp__tdd-pane__tdd_phase` with `RED`, `SUPER GREEN`, `REFINING`, `DISCOVERY`, `IDLE`; it works without the pane when the tool is absent
- the refactoring gesture and the refactoring campaign are available; the existing Mikado / Strangler content of `refactoring` and the `refactor-feature` pipeline stay reachable, merged or cross-linked so no knowledge is lost and no two skills claim the same trigger
- `clean-code` and `solid` are replaced by the richer practivizio versions, adapted
- `typescript`, `naming-audit` and `mutation-testing` are added; `mutation-testing` targets this repository's Stryker setup (`stryker.config.json`, `yarn test:mutation`)
- the practivizio debug workflow and production investigation skills are not brought in

### Adaptation

- every brought-in skill is in English and names nothing from Practicio (products, apps, people, Asana, Sentry, Tolgee, Cognito, `practicio-*` skills, French workflow names)
- examples use ReviewFlow code, layout and naming (camelCase files with layer suffix, `@/` alias + `.js`, builders, `src/modules/` backend vertical slices, `src/frontend/` frontend)
- where a brought-in rule contradicts a ReviewFlow rule, the ReviewFlow rule wins and the skill says so
- the skills speak as Robert where the practivizio skills spoke as Dave
- the Antigravity and Gemini CLI mirrors list every new or renamed skill

### Harness consistency

- `CLAUDE.md`, `docs/HARNESS-ONBOARDING.md` and the agents that preload or reference these skills point to their current names
- the `tdd-pane` mod follows the skill (product-owner decision during the lot): it accepts exactly `RED`, `SUPER GREEN`, `REFINING`, `DISCOVERY`, `IDLE`, plays a scene and gives Robert a row of lines for each, and treats SUPER GREEN and REFINING as green phases when a test run contradicts them; its tests, manifest, marketplace entry and README follow

## Scenarios

- tdd phases: {agent starts a TDD cycle with the `tdd-pane` tool loaded} → announces `RED`, then `SUPER GREEN`, then `REFINING`, then `DISCOVERY` + 0 announcement with another phase value
- pane accepts the cycle: {`tdd_phase` called with `SUPER GREEN`, `REFINING` or `DISCOVERY`} → phase shown; {called with `GREEN` or `REFACTOR`} → refused, naming the accepted phases
- pane contradiction: {red test run while `SUPER GREEN` or `REFINING` is announced} → flagged as not green yet
- tdd without pane: {tool absent} → cycle runs + no error
- tdd strategy: {cycle on `src/frontend/modules/team/usecases/loadTeam.usecase.ts`} → tools and locations taken from `.claude/rules/frontend-testing-strategy.md`
- refactoring split: {agent asked to rename a method safely} → refactoring gesture skill; {agent asked to clean a whole module until done} → refactoring campaign skill; {large migration} → Mikado / Strangler guidance still found
- mutation testing: {run mutation testing on `src/modules/tracking`} → uses `stryker.config.json` and `yarn test:mutation`
- no Practicio leak: {search `practicio`, `practivizio`, `Asana`, `Sentry`, `Dave` in `.claude/skills/`} → 0 match
- mirrors: {list Antigravity and Gemini mirrors} → `typescript`, `naming-audit`, `mutation-testing` and the refactoring skills present
