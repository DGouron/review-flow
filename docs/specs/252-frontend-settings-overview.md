# Dashboard settings, project management, economics and overview on the frontend foundation

## Status: implemented

## Context

The master plan (`docs/plans/244-frontend-clean-architecture-migration.plan.md`) migrates the dashboard to `src/frontend`, view by view, into the preview page built by lot 247 (`src/frontend/app.html`). This lot (252) plugs four views into the shell slots `overview`, `projectManagement`, `settings` and `economics` (`src/frontend/main/slots/`), following the plug contract of `docs/plans/247-frontend-app-shell.plan.md`. The legacy `src/dashboard/index.html` stays the served index page, untouched, until lot 254.

Legacy sources: `settingsModal.js`, `budgetSettings.js`, `managePanel.js`, `tokenUsage.js`, `overview.js`, and the matching parts of the inline script of `index.html` (settings modal open / tabs / SLA preview / save, global review settings, project add / remove / enable, economics sheet, budget tile and slider, `budget-status` / `budget-exceeded`, overview refresh). `aiProviderCatalog.js` is already ported (`src/frontend/shared/aiProviderCatalog.ts`). `keyInsights.js` is imported by `index.html` but never called (the stats page, lot 246, owns key insights). `collapsibleList.js` only serves `#recent-reviews`, which lot 248 renders.

Endpoints (unchanged): `/api/overview`, `/api/repositories` (GET, POST, DELETE, PATCH), `/api/project-config` (GET, PATCH), `/api/settings/model`, `/api/settings/triggerMode`, `/api/settings/reviewTimeout`, `/api/settings/language`, `/api/token-usage/summary`, `/api/budget`, `/api/budget/status`. Realtime: `init`, `state` (overview refresh), `budget-status`, `budget-exceeded`.

## Rules

### Overview

- the overview content is rendered in `#overview-section` when the shell selects the overview (`/api/overview`), and again on each realtime `init` / `state` and on each language change while the overview is selected; an answer arriving after a project was chosen is not rendered; a failed request keeps the current content
- the overview shows three panels, in order: `overview.active` (active reviews), `overview.projects` (project cards), `overview.recent` (recent reviews); a panel without items shows the server `emptyMessage`, or `Aucune review en cours`, `Aucun projet configuré`, `Aucune review récente` when the server sends no section
- an active review row shows the project name, a link `<MR|PR> #<number>` to the sanitized MR URL (new tab) and the elapsed label
- a project card shows the name, the platform, `overview.reviewCount`, `overview.readyRate` and a sparkline of its grade points (96×28, 2 px padding, nothing without points); an HTTPS `externalLink` adds a `↗` anchor labelled `overview.openDocs`, opening in a new tab
- clicking a project card opens that project (shell project selection); clicking its external link only follows the link
- a recent review row shows the project name, `<MR|PR> #<number>` and the title

### Project management

- the `Manage projects` toggle opens and closes the manage panel (`aria-expanded`, `data-open`)
- the panel lists one row per known repository (name, last two path segments with the full path as title, an on/off toggle, a remove button) and an add form (`/absolute/path/to/project`, `Add`); the list follows the shell repositories
- adding validates the path: empty → `Chemin du projet requis`, relative → `Le chemin doit être absolu` (error shown, form flashes `is-error` for 320 ms, no request); otherwise `POST /api/repositories {localPath}` with the trimmed path, the submit button `is-busy` meanwhile
- a successful add, remove or toggle hands the answered repository list to the shell (tabs and setup link follow) and clears the error; a refusal shows the server `error` (or `Erreur inconnue`), an unreachable server `Erreur réseau`; a refused add flashes the form
- removing a repository (`DELETE /api/repositories?localPath=`) marks its row `is-leaving` and publishes the new list 250 ms later; removing the open project opens the overview
- toggling (`PATCH /api/repositories?localPath=` with `{enabled}`) inverts the row state
- `Escape` in the path input clears it and the error

### Settings modal

- the header settings button and any `data-action="open-settings"` open the settings modal
- on the overview, the modal shows the notice `settings.project.none` with the global review settings (model, trigger mode, timeout, interface language)
- on a project, the modal loads `/api/project-config?path=`: a refusal shows the error notice (server error or `Configuration projet illisible`) with the global review settings; an unreachable server shows the toast `toast.error`
- a loaded config opens the modal titled `settings.title — <project name>` on the SLA tab, with the legacy defaults (provider `anthropic`, model from the config or the default model, review mode `single`, dormant threshold 30 days, SLA 24 h at 75 %, max concurrency 2)
- the SLA tab offers presets 12 h, 24 h, 48 h, 72 h and 5 d above a 4–120 h slider, a 50–90 % warning slider showing `<percent>% (<hours>h)`, the dormant threshold (14, 30, 45, 60 days) and, when the review queue provides one, the immediate impact `settings.slaImpactValue` (`is-breach` when above 0, `is-ok` otherwise); presets, sliders and the dormant threshold update these previews live
- the project tab offers provider, model (the provider's models, the configured accepted model first), review mode, review language, trigger mode, max concurrency, max diff lines, skills, then in advanced settings the quality threshold, the external link, the review timeout and the interface language; changing provider lists its models; changing model keeps the hidden legacy default model in step (`opus`, `haiku` or `sonnet`)
- saving validates in the legacy order (provider, model for provider, external link, quality threshold, max concurrency, max diff lines, dormant threshold, SLA hours, SLA warning) and shows the first error under the form without a request
- a valid save sends `PATCH /api/project-config?path=` with the editable fields, `review.mode`, and the numeric / nullable fields; a refusal shows the server error (or `Échec de la sauvegarde`); success hands the answered config to the shell, closes the modal and refreshes the shell repositories (`/api/repositories`)
- the close button, the cancel button and a click on the backdrop close the modal
- the global review settings are loaded at start (`/api/settings/model`, `/triggerMode`, `/reviewTimeout`); changing one posts it and keeps it on success; a refused or failed timeout reloads the stored timeout into the field; changing the interface language switches the page language and posts it to `/api/settings/language`

### Economics sheet

- the costs button opens the economics sheet (overlay and sheet `open`, body scroll locked) and refreshes the token usage, the budget tile and the budget slider; the close button, the overlay and `Escape` close it
- the token usage of the open project since the first day of the month (UTC) is loaded from `/api/token-usage/summary` when a project opens and when the sheet opens; without a project the tile keeps its content; a failure shows `Unable to load token usage.`
- the token usage tile shows the total cost, `<n> sessions this month · <tokens> tokens`, the providers (tokens, cost, share), the review / follow-up split, the median pull request cost when there is one, and the models (count, cost, share); an empty month shows `No reviews yet — nothing to bill.`
- token counts read `<n>`, `<n.n>k` from 1 000, `<n.n>m` from 1 000 000
- the budget tile (`/api/budget/status`, at start and on opening) shows consumed / limit, the percentage, a gauge and `Remaining: <amount>`, with the `Budget exceeded` badge and the exceeded gauge when exceeded; a failure shows `error.loading`; a successful status also writes `<consumed>/<limit>` (without `.00`) in the header budget label
- a realtime `budget-status` re-renders the budget tile; a realtime `budget-exceeded` shows the error toast `Budget dépassé — review !<mr> bloquée (<consumed>$ / <limit>$)`
- the budget slider shows the stored limit (`/api/budget`) as `$<limit>`, follows the slider live, and `Apply` posts `{limitUsd}`: success → `Saved` (ok) and the tile refreshes; refusal → the server error or `Failed`; unreachable → `Network error`
- the sheet titles, `Cap:` / `Plafond :` and `Apply` / `Appliquer` follow the language

## Scenarios

- overview render: {overview selected, `/api/overview` with 1 active review, 1 project card, 1 recent review} → three panels rendered in `#overview-section`
- overview empty sections: {payload without sections} → `Aucune review en cours`, `Aucun projet configuré`, `Aucune review récente`
- overview realtime: {overview selected, realtime `state`} → `/api/overview` fetched again
- overview stale: {overview requested, project chosen before the answer} → `#overview-section` left untouched
- overview card click: {card `/repos/api` clicked} → project `/repos/api` selected
- overview external link: {click on the card `↗`} → no project selected
- manage toggle: {toggle clicked} → `aria-expanded="true"`, `data-open="true"`
- manage add invalid: {path `relative/path`} → `Le chemin doit être absolu` + 0 request
- manage add: {path ` /repos/web `, server answers 2 repositories} → `POST {localPath: "/repos/web"}` + shell repositories = 2
- manage add refused: {server 409 `Projet déjà ajouté`} → error `Projet déjà ajouté`
- manage remove open project: {remove `/repos/api` while it is open} → overview selected + list published after 250 ms
- manage toggle row: {disable `/repos/api`} → `PATCH {enabled: false}`
- settings overview notice: {overview selected, settings opened} → notice `Open a project to edit its settings.` + global settings
- settings open project: {project loaded with SLA 48 h} → modal titled `Settings — api`, preset `48h` active
- settings refused: {config answer `success: false, error: "Projet introuvable"`} → error notice `Projet introuvable`
- settings preset: {preset `72h` clicked} → slider 72, warning output `75% (54h)`
- settings save invalid: {external link `http://x`} → `Le lien doit être en HTTPS` + 0 PATCH
- settings save: {valid form} → PATCH body with `review.mode`, numbers and nulls + config handed to the shell + modal closed + `/api/repositories` fetched
- settings save refused: {PATCH 400 `Invalid`} → error `Invalid`
- settings global change: {trigger mode `semi-auto`} → `POST /api/settings/triggerMode`
- settings interface language: {interface language `fr`} → page in French + `POST /api/settings/language`
- economics open: {project loaded, costs clicked} → sheet open + token usage, budget status and budget fetched
- economics token usage: {summary with 3 sessions, 12 345 tokens} → `3 sessions this month · 12.3k tokens`
- economics budget exceeded: {realtime `budget-exceeded` MR 42, $12.5 of $10} → toast `Budget dépassé — review !42 bloquée (12.50$ / 10$)`
- economics apply budget: {slider 300, Apply, server success} → `POST {limitUsd: 300}` + `Saved`
- economics header label: {status $12.00 / $200.00} → header `$12/$200`

## Out of Scope

- deleting the legacy modules and their tests (lot 254)
- the SLA computation of the review queue (lot 248): the settings modal only asks the queue for the immediate impact through a shell port
- fixing the legacy bugs listed in the report
