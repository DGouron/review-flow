/**
 * Dashboard module — Humble Object HTML renderer for the Live 3D Tribunal Courtroom (SPEC-242).
 * Zero DOM access; delegates all gestures via data-action attributes.
 */

import { escapeHtml } from './html.js';
import { HEARING_PHASES } from './tribunalCourtroom.js';
import { buildTribunalPortraitSvg } from './tribunalPortraits.js';

function formatMs(ms) {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return '—';
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes > 0 ? `${minutes}m ${String(seconds).padStart(2, '0')}s` : `${seconds}s`;
}

function formatCompactTokens(tokens) {
  if (!Number.isFinite(tokens) || tokens <= 0) return '0';
  if (tokens >= 1000) return `${(tokens / 1000).toFixed(1)}k`;
  return String(tokens);
}

function formatTimeShort(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(11, 19);
}

function renderSingleModeBanner(overview, t) {
  if (!overview || overview.reviewMode !== 'single') return '';
  return `<div class="card tribunal-single-banner">
  <span>${escapeHtml(t('tribunal.singleMode.banner'))}</span>
  <button type="button" class="btn btn-primary" data-action="open-settings">${escapeHtml(t('tribunal.singleMode.settings'))}</button>
</div>`;
}

function renderHeader(state, t) {
  const hearings = state.overview?.hearings ?? [];
  const selectedJobId = state.hearing?.jobId ?? state.overview?.defaultJobId ?? '';
  const optionsHtml =
    hearings.length > 0
      ? hearings
          .map((item) => {
            const prefix = item.platform === 'gitlab' ? '!' : '#';
            const liveMark = item.isLive ? '● ' : '';
            const selected = item.jobId === selectedJobId ? ' selected' : '';
            return `<option value="${escapeHtml(item.jobId)}"${selected}>${escapeHtml(`${liveMark}${prefix}${item.mrNumber} · ${item.title}`)}</option>`;
          })
          .join('')
      : `<option value="">${escapeHtml(t('tribunal.header.noHearings'))}</option>`;

  const is3d = state.mode !== '2d';
  return `<header class="tribunal-header card">
  <div class="tribunal-header-left">
    <label class="tribunal-pr-select-wrap">
      <span class="visually-hidden">${escapeHtml(t('tribunal.header.selectPr'))}</span>
      <select class="tribunal-pr-select" data-action="tribunal-select-pr" aria-label="${escapeHtml(t('tribunal.header.selectPr'))}">${optionsHtml}</select>
    </label>
    ${state.hearing ? `<span class="chip chip-mono">${escapeHtml(state.hearing.providerLabel)}</span>` : ''}
  </div>
  <div class="tribunal-header-right">
    <div class="tribunal-mode-switch" role="group">
      <button type="button" class="btn${is3d ? ' btn-primary' : ' btn-ghost'}" data-action="tribunal-mode" data-mode="3d" aria-pressed="${is3d ? 'true' : 'false'}">${escapeHtml(t('tribunal.mode.3d'))}</button>
      <button type="button" class="btn${is3d ? ' btn-ghost' : ' btn-primary'}" data-action="tribunal-mode" data-mode="2d" aria-pressed="${is3d ? 'false' : 'true'}">${escapeHtml(t('tribunal.mode.2d'))}</button>
    </div>
  </div>
</header>`;
}

function renderStepperAndPlayback(courtroom, t) {
  const activePhase = courtroom?.activePhase ?? 'opening';
  const phasesHtml = HEARING_PHASES.map(
    (phase) =>
      `<button type="button" class="tribunal-phase-btn${phase === activePhase ? ' is-active' : ''}" data-action="tribunal-phase" data-phase="${phase}" aria-pressed="${phase === activePhase ? 'true' : 'false'}">${escapeHtml(t(`tribunal.phase.${phase}`))}</button>`,
  ).join('');

  const playLabel = courtroom?.isPlaying
    ? t('tribunal.playback.pause')
    : t('tribunal.playback.play');
  const speed = courtroom?.speed ?? 1;

  return `<div class="tribunal-controls-bar">
  <div class="tribunal-stepper" role="group">${phasesHtml}</div>
  <div class="tribunal-playback">
    <button type="button" class="btn btn-ghost" data-action="tribunal-play-toggle">${escapeHtml(playLabel)}</button>
    <button type="button" class="btn btn-ghost mono" data-action="tribunal-speed">${speed}×</button>
    <button type="button" class="btn btn-ghost" data-action="tribunal-replay">${escapeHtml(t('tribunal.playback.replay'))}</button>
  </div>
</div>`;
}

function renderVoiceDock(courtroom, t) {
  const event = courtroom?.activeEvent ?? null;
  const speaker = courtroom?.activeSpeaker ?? null;
  const counter = `${courtroom?.eventIndex ?? 0}/${courtroom?.eventCount ?? 0}`;

  if (!event || !speaker) {
    return `<section class="card tribunal-voice-dock" aria-label="${escapeHtml(t('tribunal.voiceDock.title'))}">
  <div class="tribunal-voice-empty">${escapeHtml(t('tribunal.voiceDock.idle'))}</div>
</section>`;
  }

  const portrait = buildTribunalPortraitSvg(
    speaker.persona.portraitPreset,
    speaker.persona.accentColor,
    46,
  );
  return `<section class="card tribunal-voice-dock" aria-label="${escapeHtml(t('tribunal.voiceDock.title'))}">
  <div class="tribunal-voice-avatar">${portrait}</div>
  <div class="tribunal-voice-body">
    <div class="tribunal-voice-meta">
      <span class="tribunal-voice-kicker">${escapeHtml(t('tribunal.voiceDock.title'))}</span>
      <strong>${escapeHtml(speaker.persona.displayName)}</strong>
      <span class="tribunal-tag-badge" data-tag="${escapeHtml(event.tag)}">${escapeHtml(t(`tribunal.tag.${event.tag}`))}</span>
      <span class="mono view-subtitle">${escapeHtml(formatTimeShort(event.timestamp))}</span>
    </div>
    <p class="tribunal-voice-quote">“${escapeHtml(event.text)}”</p>
  </div>
  <div class="tribunal-voice-nav">
    <span class="mono view-subtitle">${escapeHtml(counter)}</span>
    <button type="button" class="btn btn-ghost" data-action="tribunal-step" data-delta="-1" aria-label="${escapeHtml(t('tribunal.playback.prev'))}">←</button>
    <button type="button" class="btn btn-ghost" data-action="tribunal-step" data-delta="1" aria-label="${escapeHtml(t('tribunal.playback.next'))}">→</button>
  </div>
</section>`;
}

function renderSchematic2D(hearing, selectedRole, t) {
  const cards = (hearing?.roles ?? [])
    .map((entry) => {
      const selected = entry.role === selectedRole;
      const portrait = buildTribunalPortraitSvg(
        entry.persona.portraitPreset,
        entry.persona.accentColor,
        52,
      );
      return `<button type="button" class="tribunal-schematic-card${selected ? ' is-selected' : ''}" data-action="tribunal-select-role" data-role="${escapeHtml(entry.role)}" aria-pressed="${selected ? 'true' : 'false'}">
  <div class="tribunal-schematic-head">
    ${portrait}
    <div>
      <div class="tribunal-schematic-name">${escapeHtml(entry.persona.displayName)}</div>
      <div class="view-subtitle">${escapeHtml(entry.persona.titleFr)}</div>
    </div>
    <span class="tribunal-status-pill is-${escapeHtml(entry.status)}">${escapeHtml(t(`tribunal.status.${entry.status}`))}</span>
  </div>
  <div class="tribunal-schematic-meta mono">${escapeHtml(entry.providerLabel)} / ${escapeHtml(entry.modelLabel)} · ${escapeHtml(formatMs(entry.durationMs))}</div>
</button>`;
    })
    .join('');

  return `<div class="tribunal-schematic-grid" role="region" aria-label="${escapeHtml(t('tribunal.mode.2d'))}">${cards}</div>`;
}

function renderStage(state, t) {
  if (state.mode === '2d') {
    return renderSchematic2D(state.hearing, state.selectedRole, t);
  }
  const reducedNote = state.reducedMotion
    ? `<span class="view-subtitle">${escapeHtml(t('tribunal.reducedMotion.note'))}</span>`
    : '';
  return `<div class="tribunal-stage-wrap card">
  <div class="tribunal-camera-toolbar">
    <span class="view-subtitle">${escapeHtml(t('tribunal.camera.hint'))}</span>
    <div class="tribunal-camera-actions">
      ${reducedNote}
      <button type="button" class="btn btn-ghost" data-action="tribunal-toggle-orbit" aria-pressed="${state.autoOrbit ? 'true' : 'false'}">${escapeHtml(t('tribunal.camera.orbit'))}</button>
      <button type="button" class="btn btn-ghost" data-action="tribunal-reset-camera">${escapeHtml(t('tribunal.camera.reset'))}</button>
    </div>
  </div>
  <canvas id="tribunal-canvas" class="tribunal-canvas" width="960" height="520"></canvas>
</div>`;
}

function renderTranscriptPanel(hearing, courtroom, t) {
  const events = courtroom?.visibleEvents ?? [];
  if (events.length === 0) {
    return `<p class="view-subtitle">${escapeHtml(t('tribunal.side.emptyTranscript'))}</p>`;
  }
  const roleMap = new Map((hearing?.roles ?? []).map((entry) => [entry.role, entry]));
  return `<ol class="tribunal-transcript-list">${events
    .map((event, index) => {
      const sender = roleMap.get(event.sender);
      const portrait = sender
        ? buildTribunalPortraitSvg(sender.persona.portraitPreset, sender.persona.accentColor, 30)
        : '';
      const active = courtroom?.activeEvent?.id === event.id;
      return `<li class="tribunal-transcript-item${active ? ' is-active' : ''}">
  <button type="button" class="tribunal-transcript-btn" data-action="tribunal-select-event" data-index="${index}">
    <span class="tribunal-transcript-avatar">${portrait}</span>
    <span class="tribunal-transcript-content">
      <span class="tribunal-transcript-meta">
        <strong>${escapeHtml(sender?.persona.displayName ?? event.sender)}</strong>
        <span class="tribunal-tag-badge" data-tag="${escapeHtml(event.tag)}">${escapeHtml(t(`tribunal.tag.${event.tag}`))}</span>
        <span class="mono view-subtitle">${escapeHtml(formatTimeShort(event.timestamp))}</span>
      </span>
      <span class="tribunal-transcript-text">${escapeHtml(event.text)}</span>
    </span>
  </button>
</li>`;
    })
    .join('')}</ol>`;
}

function renderAgentDossier(hearing, selectedRole, t) {
  const roleEntry =
    (hearing?.roles ?? []).find((entry) => entry.role === selectedRole) ??
    hearing?.roles?.[0] ??
    null;
  if (!roleEntry) return '';

  const portrait = buildTribunalPortraitSvg(
    roleEntry.persona.portraitPreset,
    roleEntry.persona.accentColor,
    64,
  );
  const statements = (hearing?.events ?? []).filter((event) => event.sender === roleEntry.role);
  const statementsHtml =
    statements.length > 0
      ? `<ul class="tribunal-dossier-statements">${statements.map((item) => `<li><span class="tribunal-tag-badge">${escapeHtml(t(`tribunal.tag.${item.tag}`))}</span> ${escapeHtml(item.text)}</li>`).join('')}</ul>`
      : `<p class="view-subtitle">${escapeHtml(t('tribunal.dossier.noStatements'))}</p>`;

  return `<div class="tribunal-dossier">
  <div class="tribunal-dossier-head">
    ${portrait}
    <div>
      <h3>${escapeHtml(roleEntry.persona.displayName)}</h3>
      <p class="view-subtitle">${escapeHtml(roleEntry.persona.voiceTaglineFr)}</p>
      <span class="tribunal-status-pill is-${escapeHtml(roleEntry.status)}">${escapeHtml(t(`tribunal.status.${roleEntry.status}`))}</span>
    </div>
  </div>
  <dl class="tribunal-dossier-grid">
    <div><dt>${escapeHtml(t('tribunal.dossier.engine'))}</dt><dd class="mono">${escapeHtml(roleEntry.providerLabel)} / ${escapeHtml(roleEntry.modelLabel)}</dd></div>
    <div><dt>${escapeHtml(t('tribunal.dossier.duration'))}</dt><dd class="mono">${escapeHtml(formatMs(roleEntry.durationMs))}</dd></div>
    <div><dt>${escapeHtml(t('tribunal.dossier.tokens'))}</dt><dd class="mono">${escapeHtml(formatCompactTokens(roleEntry.totalTokens))} · $${roleEntry.costUsd.toFixed(2)}</dd></div>
    <div><dt>${escapeHtml(t('tribunal.dossier.tools'))}</dt><dd class="mono">${escapeHtml(roleEntry.persona.toolPermissions)}</dd></div>
  </dl>
  <h4>${escapeHtml(t('tribunal.dossier.statements'))}</h4>
  ${statementsHtml}
</div>`;
}

function renderSidePanel(state, t) {
  const isTranscript = state.sideTab !== 'dossier';
  return `<aside class="card tribunal-side-panel">
  <div class="tribunal-side-tabs" role="tablist">
    <button type="button" role="tab" class="team-tab${isTranscript ? ' active' : ''}" aria-selected="${isTranscript ? 'true' : 'false'}" data-action="tribunal-side-tab" data-side-tab="transcript">${escapeHtml(t('tribunal.side.transcript'))}</button>
    <button type="button" role="tab" class="team-tab${isTranscript ? '' : ' active'}" aria-selected="${isTranscript ? 'false' : 'true'}" data-action="tribunal-side-tab" data-side-tab="dossier">${escapeHtml(t('tribunal.side.dossier'))}</button>
  </div>
  <div class="tribunal-side-body">
    ${isTranscript ? renderTranscriptPanel(state.hearing, state.courtroom, t) : renderAgentDossier(state.hearing, state.selectedRole, t)}
  </div>
</aside>`;
}

export function renderTribunalViewHtml(state, t) {
  const banner = renderSingleModeBanner(state.overview, t);
  if (!state.hearing) {
    return `${renderHeader(state, t)}
${banner}
<div class="card team-empty">${escapeHtml(t('tribunal.header.noHearings'))}</div>`;
  }

  return `${renderHeader(state, t)}
${banner}
${renderStepperAndPlayback(state.courtroom, t)}
<div class="tribunal-workspace">
  <div class="tribunal-main-stage">
    ${renderStage(state, t)}
    ${renderVoiceDock(state.courtroom, t)}
  </div>
  ${renderSidePanel(state, t)}
</div>`;
}
