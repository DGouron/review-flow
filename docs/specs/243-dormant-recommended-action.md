# Choose the recommended action for dormant pull requests per project

## Status: drafted

## Context

SPEC-238 gave the `Dormantes` lane three ways to deal with inactive pull requests: park them locally, nudge their author, or close them politely on GitHub/GitLab. Today the lane always pushes `Parquer` as the primary action, whatever the team's habits. Some teams prefer to nudge first, others close aggressively to keep the platform tidy. The Settings mockup (SLA tab, "Politique PR dormantes") adds a `Action recommandée` select next to the dormant threshold so each project picks which of the three actions the lane puts forward. The choice only changes emphasis and the one-click lane action — it never acts on its own.

## Rules

### Setting

- each project has a recommended dormant action: `park` (default), `nudge` or `close`
- a project without the setting behaves as `park`
- the setting is edited in Settings → SLA tab, in the dormant policy section, next to the dormant threshold, with the labels `Parquer`, `Relancer l'auteur` and `Fermer sur GitHub/GitLab (branche conservée)`
- the setting is saved per project with the other dormant policy settings; any other value is refused with `Action recommandée invalide`

### Emphasis in the `Dormantes` lane

- on every dormant row, the recommended action is the primary button; the two other actions stay available as secondary buttons
- in the selection bar of the `Dormantes` lane, the recommended action is the primary button
- in the dormant concentration banner, the recommended action is listed first and is the primary button
- the lane context bar offers a single lane-wide button for the recommended action, counting the dormant pull requests currently listed (author filter applied): `Parquer tout (N)`, `Relancer tout (N)` or `Fermer tout sur GitHub/GitLab (N)`

### Safety

- the recommended action never runs automatically: a pull request becoming dormant triggers no park, no nudge and no platform call
- `Relancer tout (N)` keeps the existing two-step confirmation
- `Fermer tout … (N)` opens the existing polite close confirmation modal listing the target pull requests; nothing is closed before confirmation
- `Parquer tout (N)` keeps the existing undo toast

## Scenarios

- default: {project without recommended action, 58 dormant PRs} → rows primary `Parquer` + context bar `Parquer tout (58)`
- choose nudge: {Settings → action `Relancer l'auteur`, saved} → rows primary `Relancer` + context bar `Relancer tout (58)`
- choose close: {action `close`, reviewer clicks `Fermer tout sur GitHub (58)`} → confirmation modal lists 58 PRs + 0 PR closed before confirmation
- author filter: {action `park`, lane filtered on `@lucas.morel` with 12 dormant PRs} → context bar `Parquer tout (12)` + only those 12 parked
- never automatic: {action `close`, PR #4801 crosses the 30-day threshold} → PR #4801 listed in `Dormantes` + 0 platform call
- per project: {acme-storefront set to `nudge`, other project untouched} → other project still recommends `Parquer`
- banner order: {action `nudge`, `@thomas` has 12 dormant PRs} → banner shows `Relancer` first as primary action
- invalid value: {dormant recommended action "delete"} → reject "Action recommandée invalide"
- undo bulk park: {`Parquer tout (58)` clicked, reviewer clicks `Annuler` in toast} → 58 PRs back in `Dormantes`

## Out of Scope

- scheduled or automatic execution of the recommended action
- a different recommended action per author or per pull request
- changing the dormant threshold values or the concentration banner threshold (SPEC-238)

## Glossary

| Term | Definition |
|------|------------|
| recommended dormant action | The action a project puts forward for dormant pull requests: park, nudge or close; it changes which button is primary, never runs by itself |
| lane-wide action | The context bar button applying the recommended action to every dormant pull request currently listed |
