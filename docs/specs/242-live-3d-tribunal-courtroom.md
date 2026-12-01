# Visualize an orchestrated pull request review as a live 3D Tribunal courtroom

## Status: implemented

## Context

In orchestrated review mode ([SPEC-235](235-role-session-launcher.md), [SPEC-236](236-orchestrated-review-mode.md)), a pull request review runs across seven specialized roles: a clerk (`greffe`) that opens the hearing and dispatches four read-only parallel audit lots (`lot:bugs`, `lot:architecture`, `lot:lisibilite`, `lot:tests`), followed by an adversarial challenger (`contradiction`) and a final arbiter (`arbitre`). Today, while a review runs, the dashboard only shows a flat status line; reviewers cannot see which agents are working, how findings flow between them via `SendMessage`, what each role actually argued in its own tone of voice, or where time and tokens are spent. This spec adds a dedicated `Tribunal` / `Courtroom` view focused on a target pull request, rendering an interactive, zero-dependency 3D wireframe courtroom with distinct procedural avatars, live voice bubbles, real-time message arcs, and an agent inspector.

## Rules

### Navigation and target pull request scoping

- a top-level `Tribunal` (FR) / `Courtroom` (EN) navigation tab appears in the dashboard shell with a pulsing live indicator when at least one orchestrated review is active on the selected project
- the view always focuses on one target pull request at a time, scoped strictly to the currently selected project (1 repository = 1 project)
- users can enter the `Tribunal` view in three ways:
  - clicking the `Tribunal` / `Courtroom` nav tab (defaults to the active orchestrated review, or the most recent orchestrated pull request if none is running)
  - clicking `Audience 3D` / `3D Hearing` directly on a running review row in the `Reviews` queue
  - clicking `Audience 3D` / `3D Hearing` inside the `Détail PR` side panel to inspect or replay that specific pull request's hearing
- a pull request selector in the Tribunal header lets the user switch between active or recent orchestrated pull requests of the current project without leaving the view

### Seven orchestrated roles, hybrid character avatars (Option 3), and authentic voices

- the courtroom renders all seven domain roles defined in `ReviewRole` (`greffe`, `lot:bugs`, `lot:architecture`, `lot:lisibilite`, `lot:tests`, `contradiction`, `arbitre`) in a wide, airy three-tier amphitheater occupying at least 80% of the stage width with automatic nameplate collision avoidance:
  - central podium: `greffe` (orchestrating clerk)
  - wide front semicircle audit tier: the four parallel read-only lots (`lot:bugs`, `lot:architecture`, `lot:lisibilite`, `lot:tests`)
  - elevated upper bench: `contradiction` (adversarial challenger) and `arbitre` (verdict bench)
- each role is represented by a hybrid avatar: a distinct editorial neon line-art character portrait bust (custom offline SVG medallion with recognizable silhouette and role attribute) framed by counter-rotating 3D perspective-projected wireframe gyroscopic rings on a 2D Canvas (zero external 3D engine dependency, zero CDN requests, offline-first)
- display names, portrait presets, and voice taglines for each role are configurable per project or derived from the project's review skill metadata (for example `Dave` for `greffe`, `Zaz` for `contradiction`), falling back to clean defaults when unspecified
- each role displays its live operational state (`idle`, `running`, `done`, `timeout`, `failed`) through ring rotation speed, glow intensity, floor radar pulses, completion check badge, and a live radial voice equalizer arc around the active speaker's portrait
- all AI model and provider labels displayed in the courtroom are 100% provider-agnostic (derived from the project's configured AI provider and role model tier, never hardcoded to one vendor)

### Live hearing telemetry, message flows, and zero-occlusion voice dock

- a backend endpoint (`GET /api/tribunal/:jobId` or SSE/WebSocket events) streams normalized hearing events for the target pull request: phase transitions (`opening`, `audit`, `contradiction`, `verdict`), per-role session status, elapsed duration, token/cost snapshots, and sanitized cross-session messages exchanged via `SendMessage`
- every cross-session message triggers animated glowing 3D particle arcs from the sender avatar to its recipient(s) along curved trajectories
- active speech never floats on top of or occludes the 3D avatars: a dedicated `À la parole` / `Now speaking` dock bar directly below the stage displays the speaking agent's character portrait, animated audio waveform, role badge, event tag (`DISPATCH`, `BLOQUANT` / `BLOCKER`, `ARCHI`, `CLEAN CODE`, `TESTS`, `OBJECTION`, `VERDICT`), timestamp, manual step controls (`←` / `→`), and authentic live quote
- an uncluttered side panel beside the stage uses two tabs — `Compte-rendu d'audience` / `Court Transcript` (spacious timeline with mini-portraits) and `Fiche agent` / `Agent Dossier` (full inspector) — avoiding duplicate repetition of the active quote

### Interactive 3D controls, inspector, and accessibility

- default framing keeps auto-orbit off for maximum readability; users can drag to orbit the 3D camera (yaw and pitch), scroll to zoom, optionally toggle auto-orbit, reset camera framing, and click any 3D avatar to open its `Fiche agent` / `Agent Dossier`
- the `Fiche agent` / `Agent Dossier` displays the selected agent's character portrait, status pill, voice persona tagline, configured AI provider/model, elapsed duration, token/cost usage, sandbox tool permissions (`Read · Glob · Grep · SendMessage`), and its hearing statements
- a four-phase stepper (`1. Ouverture · Greffe`, `2. Instruction · 4 Lots`, `3. Contradiction`, `4. Verdict · Arbitre`) plus playback controls (`Play / Pause`, `1× / 2×`, `Replay`) allow replaying completed hearings step by step
- users can toggle between `Vue 3D` / `3D Stage` and `Schéma 2D` / `2D Schematic` at any time (hiding 3D-only camera controls and hints in 2D mode); when the OS signals `prefers-reduced-motion: reduce`, continuous 3D rotation, bobbing, voice bars, and particle motion pause automatically and the 2D schematic remains fully functional
- all labels, phase names, event tags, controls, and status pills support live `FR / EN` switching and respect the `a/A` accessibility text-size scaling without horizontal overflow

## Scenarios

- target PR deep-link: {user clicks `Audience 3D` on PR `!4918` in `Détail PR`} → `Tribunal` opens directly on `!4918` with its 7 role avatars and live or replayed hearing state
- live dispatch animation: {`greffe` launches the 4 parallel audit lots} → `greffe` avatar glows as active speaker, speech bubble quotes the clerk's opening, and glowing 3D message arcs travel simultaneously to `lot:bugs`, `lot:architecture`, `lot:lisibilite`, and `lot:tests`
- authentic live voices: {`lot:bugs` reports a blocking issue, then `contradiction` challenges a low-signal nit} → speech bubble and transcript display each agent's authentic message with its role color, timestamp, and event tag
- avatar inspection: {user clicks `lot:architecture` 3D avatar on canvas} → inspector updates to `lot:architecture` with its spinning mini-avatar, provider/model, elapsed time, tokens/cost, read-only tool permissions, and latest finding
- timeout resilience visibility: {`lot:tests` exceeds `review.roleTimeoutMinutes`} → `lot:tests` switches to amber `Timeout` state with its final measured duration and token count preserved while the other lots continue uninterrupted
- completed hearing replay: {user opens `Tribunal` for an already-reviewed PR and clicks `3. Contradiction` or `Replay`} → courtroom steps through recorded hearing phases and finishes on `arbitre` verdict
- reduced-motion & 2D fallback: {user activates `Schéma 2D` or has `prefers-reduced-motion: reduce`} → courtroom renders an accessible keyboard-navigable card layout of all 7 roles with zero continuous motion
- bilingual & single-mode project: {user switches language to `EN` on a project in `review.mode: single`} → UI renders in English (`Courtroom`) and indicates the project currently uses single-session mode with a quick link to enable orchestrated mode in project settings

## Out of Scope

- importing heavy third-party 3D libraries (`three.js`, `babylon.js`) or external CDN assets
- mutating pull request code, posting platform comments directly from the 3D scene, or overriding read-only role session sandboxes
- exposing raw secrets or unsanitized tool stdout in the live transcript (all transcript payloads must pass secret redaction before reaching the dashboard)

## Glossary

| Term | Definition |
|------|------------|
| Tribunal / Courtroom | Interactive 3D visualization of an orchestrated pull request review hearing across all 7 domain roles |
| role avatar | Distinct procedural 3D wireframe polyhedron representing one `ReviewRole` on the canvas |
| hearing event | Timestamped state transition or sanitized `SendMessage` exchange emitted during an orchestrated review |
| 2D schematic fallback | Accessible, motion-free card grid equivalent of the 3D courtroom for `prefers-reduced-motion` or quick scanning |
