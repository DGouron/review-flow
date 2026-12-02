import type {
  SchematicCardViewModel,
  StageSceneViewModel,
  TribunalStageViewModel,
  VoiceDockViewModel,
} from '@/frontend/modules/tribunal/interface-adapters/viewModels/tribunalPage.viewModel.js';
import { tribunalPortraitView } from '@/frontend/modules/tribunal/interface-adapters/views/tribunalPortrait.view.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

function schematicCardView(card: SchematicCardViewModel): SafeHtml {
  return html`<button type="button" class="tribunal-schematic-card${card.isSelected ? ' is-selected' : ''}" data-action="tribunal-select-role" data-role="${card.role}" aria-pressed="${card.isSelected ? 'true' : 'false'}">
  <div class="tribunal-schematic-head">
    ${tribunalPortraitView(card.portrait)}
    <div>
      <div class="tribunal-schematic-name">${card.name}</div>
      <div class="view-subtitle">${card.title}</div>
    </div>
    <span class="tribunal-status-pill is-${card.status}">${card.statusLabel}</span>
  </div>
  <div class="tribunal-schematic-meta mono">${card.engineLine}</div>
</button>`;
}

function sceneView(scene: StageSceneViewModel): SafeHtml {
  switch (scene.kind) {
    case 'canvas':
      return html`<canvas id="tribunal-canvas" class="tribunal-canvas" width="960" height="520"></canvas>`;
    case 'schematic':
      return html`<div class="tribunal-schematic-grid" role="region" aria-label="${scene.ariaLabel}">${scene.cards.map(schematicCardView)}</div>`;
  }
}

function stageActionsView(stage: TribunalStageViewModel): SafeHtml {
  const cameraButtons = stage.camera
    ? html`<button type="button" class="tribunal-control" data-action="tribunal-toggle-orbit" aria-pressed="${stage.camera.isOrbitPressed ? 'true' : 'false'}">${stage.camera.orbitLabel}</button>
      <button type="button" class="tribunal-control" data-action="tribunal-reset-camera">${stage.camera.resetLabel}</button>`
    : '';
  return html`<div class="tribunal-camera-actions">
      ${cameraButtons}
      <button type="button" class="tribunal-control is-strong" data-action="tribunal-mode" data-mode="${stage.nextMode}" aria-pressed="false">${stage.nextModeLabel}</button>
    </div>`;
}

function voiceDockView(dock: VoiceDockViewModel): SafeHtml {
  if (dock.kind === 'idle') {
    return html`<div class="tribunal-voice-dock" aria-label="${dock.title}">
  <div class="tribunal-voice-empty">${dock.idleText}</div>
</div>`;
  }
  const recipients = dock.recipients
    ? html`<span class="tribunal-muted">${dock.recipients}</span>`
    : '';
  const soundBars = dock.showsSoundBars
    ? html`<span class="tribunal-sound-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>`
    : '';
  return html`<div class="tribunal-voice-dock" aria-label="${dock.title}" style="--speaker-accent: ${dock.accent}">
  <div class="tribunal-voice-avatar">${tribunalPortraitView(dock.portrait)}<span class="tribunal-voice-clock mono">${dock.clock}</span></div>
  <div class="tribunal-voice-body">
    <div class="tribunal-voice-meta">
      <span class="tribunal-voice-kicker mono">${dock.title}</span>
      <strong class="tribunal-voice-name">${dock.speaker}</strong>
      ${recipients}
      <span class="tribunal-tag-badge mono" data-tag="${dock.tag}">${dock.tagLabel}</span>
      ${soundBars}
    </div>
    <p class="tribunal-voice-quote">${dock.quote}</p>
  </div>
  <div class="tribunal-voice-nav">
    <button type="button" class="tribunal-control" data-action="tribunal-step" data-delta="-1" aria-label="${dock.previousLabel}">←</button>
    <button type="button" class="tribunal-control" data-action="tribunal-step" data-delta="1" aria-label="${dock.nextLabel}">→</button>
  </div>
</div>`;
}

/** Legacy `renderStage`: the pull request line, the scene, its foot and the voice dock. */
export function tribunalStageView(stage: TribunalStageViewModel): SafeHtml {
  const branches = stage.branches
    ? html`<span class="mono tribunal-muted">${stage.branches}</span>`
    : '';
  const reducedNote = stage.reducedMotionNote
    ? html`<span class="tribunal-muted">${stage.reducedMotionNote}</span>`
    : '';
  return html`<section class="tribunal-stage" aria-label="${stage.title}">
  <div class="tribunal-stage-head">
    <div class="tribunal-stage-pr"><span class="tribunal-pr-chip mono">${stage.reference}</span><span class="tribunal-stage-title">${stage.title}</span>${branches}</div>
    ${stageActionsView(stage)}
  </div>
  <div class="tribunal-scene">${sceneView(stage.scene)}<div class="tribunal-stage-foot mono"><span>${stage.hint}${stage.reducedMotionNote ? ' · ' : ''}${reducedNote}</span><span>${stage.agentsLabel}</span></div></div>
  ${voiceDockView(stage.voiceDock)}
</section>`;
}
