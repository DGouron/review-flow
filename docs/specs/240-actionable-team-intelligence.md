# Replace individual team scorecards with actionable, blameless team intelligence

## Status: implemented

## Context

Individual developer scorecards (numeric ratings out of 10, gamified nicknames, and personal rankings) create a surveillance feel that encourages metric gaming and does not tell a team what concrete action to take next. Meanwhile, ReviewFlow already observes every pull request lifecycle and blocking finding across the repository. This spec replaces individual scoring in the `Équipe` view with collective, blameless, actionable team intelligence: cycle-time bottleneck diagnosis, recurring blocking defect patterns with one-click preventive actions, knowledge-silo (bus factor) alerts, and review-load balancing.

## Rules

### Blameless team-first layout

- the `Équipe` view opens on the `Flux & Blocages` tab by default, with a secondary `Entraide & Charge` tab
- no individual numeric score out of 10, no gamified developer nickname or archetype, and no competitive developer ranking appear anywhere in the `Équipe` view
- all data is scoped strictly to the currently selected project (1 repository = 1 project)

### Cycle-time bottleneck breakdown

- the view displays the project's rolling 30-day average pull request cycle time broken into three phases: waiting for first review, author fix rounds, and waiting for final approval, compared against the project's configured SLA target
- the longest phase is highlighted as the primary bottleneck (`Goulot n°1`) alongside a direct button to open the filtered queue for breached pull requests
- when fewer than 3 completed pull requests exist in the last 30 days, the section displays a clear French empty state (`Pas assez de pull requests terminées sur les 30 derniers jours pour analyser le cycle`) instead of misleading averages

### Recurring blocking defect patterns

- ReviewFlow aggregates recurring blocking findings from the last 30 days of completed reviews into ranked defect patterns, each showing its title, occurrence count, share of total blocking findings, trend, affected scopes, and delivery impact
- clicking a scope badge on a pattern jumps directly to the `Reviews` view filtered on that scope
- each pattern offers an immediate preventive action tailored to the pattern type:
  - preview and copy/apply a generated PR checklist, audit rule, lint rule, or 15-minute team workshop brief in a confirmation modal
  - or apply a direct project configuration adjustment (such as lowering the oversized pull request line budget)
- an `Exporter le plan d'action` button exports the current team bottlenecks, top patterns, and silo actions as a shareable Markdown report

### Knowledge silos (Bus Factor) and review-load balance

- for each active code scope with at least 5 reviews in the last 30 days, ReviewFlow calculates the bus factor (number of distinct reviewers covering 80% of reviews on that scope)
- any scope with bus factor 1 is flagged as a knowledge silo naming the primary reviewer, their share, and a suggested co-reviewer from the team with a one-click `Associer` toggle to record co-review pairing
- a 7-day review-load chart shows reviews completed per reviewer and flags reviewers carrying an excessive share (`surchargé`) to help rebalance review assignments
- if dormant pull requests exist on the project, a concise backlog-hygiene callout links directly to the `Dormantes` lane

### Constructive contributor support (`Entraide & Charge`)

- each contributor card displays their active domains, 7-day review load, clickable counters into the `Reviews` view (`corrections`, `prêtes`, `hors SLA`, `dormantes`), and one factual support suggestion (`Piste d'entraide`) focused on unblocking flow or lightening review overload

## Scenarios

- blameless default view: {user opens `Équipe` on project with 20 completed reviews} → `Flux & Blocages` active, cycle-time breakdown and top patterns shown, zero `/10` individual scores or nicknames
- insufficient history: {project has only 2 completed reviews in last 30 days} → shows `Pas assez de pull requests terminées sur les 30 derniers jours pour analyser le cycle`
- bottleneck identification: {average wait 18h, fix rounds 14h, final approval 9h} → `Attente 1re review` highlighted as `Goulot n°1` (44%) with link to hors-SLA queue
- pattern scope jump: {user clicks scope `checkout` on top pattern} → switches to `Reviews` view filtered on `checkout`
- pattern preventive action: {user clicks `Générer checklist PR + règle d’audit` on a pattern} → confirmation modal opens with generated Markdown snippet and `Appliquer au dépôt` action
- budget quick-apply pattern: {user clicks `Fixer le seuil projet à 600 lignes` on oversized-PR pattern} → project max diff line budget updates to 600 and pattern marked applied
- knowledge silo detection: {scope `checkout` has 9 of 10 reviews done by `@claire`} → flagged `Bus factor 1` with co-reviewer pairing button
- co-reviewer pairing: {user clicks `Associer @hugo` on `checkout` silo} → bus factor reflects active pairing (`Co-reviewer actif`)
- review-load overload flag: {`@claire` completed 19 reviews in 7 days while team median is 6} → `@claire` flagged `surchargé`
- export action plan: {user clicks `Exporter le plan d'action`} → downloads or copies a Markdown summary containing cycle-time bottleneck, top patterns, and silo actions

## Out of Scope

- individual performance evaluation, salary/HR reporting, or cross-developer leaderboards
- automatic GitHub/GitLab CODEOWNERS file commits without user confirmation
- cross-repository aggregated team dashboards (strictly 1 repo = 1 project)

## Glossary

| Term | Definition |
|------|------------|
| cycle-time breakdown | Split of average PR duration into first-review wait, fix rounds, and final approval wait |
| defect pattern | A recurring root cause aggregated from multiple blocking AI review findings across a project |
| bus factor | Minimum number of reviewers accounting for 80% of reviews within a given code scope |
| co-reviewer pairing | Recording a secondary reviewer on a bus-factor-1 scope to share domain knowledge |
