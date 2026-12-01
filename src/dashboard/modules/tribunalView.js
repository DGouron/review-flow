/**
 * Dashboard module — Humble Object HTML renderer for the Live 3D Tribunal Courtroom (SPEC-242).
 * Zero DOM access; delegates all gestures via data-action attributes.
 */

import { escapeHtml } from './html.js';
import { icon } from './icons.js';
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

function referenceOf(hearing) {
  return `${hearing.platform === 'gitlab' ? '!' : '#'}${hearing.mrNumber}`;
}

function formatHearingClock(timestamp, startedAt) {
  const elapsedMs = Date.parse(timestamp) - Date.parse(startedAt);
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) return formatTimeShort(timestamp);
  const totalSeconds = Math.floor(elapsedMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(totalSeconds % 60).padStart(2, '0')}`;
}

function roleNames(hearing, roles) {
  const roleMap = new Map((hearing?.roles ?? []).map((entry) => [entry.role, entry]));
  return roles.map((role) => roleMap.get(role)?.persona.displayName ?? role).join(', ');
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

  const hearing = state.hearing;
  const liveDot = hearing?.isLive
    ? '<span class="tribunal-live-dot" aria-hidden="true"></span>'
    : '';
  const titleText = hearing
    ? `Tribunal — ${t(hearing.isLive ? 'tribunal.header.live' : 'tribunal.header.closed')} — ${referenceOf(hearing)}`
    : 'Tribunal';
  const detailButton = hearing
    ? `<button type="button" class="view-header-button is-ember" data-action="open-history" data-mr-id="${escapeHtml(`${hearing.platform}-${hearing.projectPath}-${hearing.mrNumber}`)}">${escapeHtml(t('tribunal.header.openDetail'))}</button>`
    : '';
  return `<div class="view-header tribunal-header">
  <div class="view-header-text">
    <h2 class="tribunal-title">${liveDot}${escapeHtml(titleText)}</h2>
    <p class="view-header-subtitle">${escapeHtml(t('tribunal.header.subtitle'))}</p>
  </div>
  <div class="view-header-actions">
    <label class="tribunal-pr-select-wrap" for="tribunal-pr-select">
      <span class="tribunal-pr-label">${escapeHtml(t('tribunal.header.prLabel'))}</span>
      <select id="tribunal-pr-select" name="tribunalPr" class="tribunal-pr-select mono" data-action="tribunal-select-pr" aria-label="${escapeHtml(t('tribunal.header.selectPr'))}">${optionsHtml}</select>
    </label>
    ${detailButton}
  </div>
</div>`;
}

function phaseStateClass(phase, activePhase) {
  const phaseIndex = HEARING_PHASES.indexOf(phase);
  const activeIndex = HEARING_PHASES.indexOf(activePhase);
  if (phaseIndex === activeIndex) return ' is-active';
  return phaseIndex < activeIndex ? ' is-done' : '';
}

function renderStepperAndPlayback(courtroom, t) {
  const activePhase = courtroom?.activePhase ?? 'opening';
  const phasesHtml = HEARING_PHASES.map(
    (phase) =>
      `<button type="button" class="tribunal-phase-btn${phaseStateClass(phase, activePhase)}" data-action="tribunal-phase" data-phase="${phase}" aria-pressed="${phase === activePhase ? 'true' : 'false'}"><span class="tribunal-phase-dot" aria-hidden="true"></span>${escapeHtml(t(`tribunal.phase.${phase}`))}</button>`,
  ).join('');

  const isPlaying = courtroom?.isPlaying === true;
  const playLabel = isPlaying ? t('tribunal.playback.pause') : t('tribunal.playback.play');
  const speed = courtroom?.speed ?? 1;

  return `<div class="tribunal-controls-bar">
  <div class="tribunal-stepper" role="group">${phasesHtml}</div>
  <div class="tribunal-playback">
    <button type="button" class="tribunal-control is-primary" data-action="tribunal-play-toggle">${icon(isPlaying ? 'pause' : 'play')}${escapeHtml(playLabel)}</button>
    <button type="button" class="tribunal-control mono" data-action="tribunal-speed">${speed}×</button>
    <button type="button" class="tribunal-control" data-action="tribunal-replay">${icon('rotate-ccw')}${escapeHtml(t('tribunal.playback.replay'))}</button>
  </div>
</div>`;
}

function renderVoiceDock(hearing, courtroom, t) {
  const event = courtroom?.activeEvent ?? null;
  const speaker = courtroom?.activeSpeaker ?? null;

  if (!event || !speaker) {
    return `<div class="tribunal-voice-dock" aria-label="${escapeHtml(t('tribunal.voiceDock.title'))}">
  <div class="tribunal-voice-empty">${escapeHtml(t('tribunal.voiceDock.idle'))}</div>
</div>`;
  }

  const accent = escapeHtml(speaker.persona.accentColor);
  const portrait = buildTribunalPortraitSvg(
    speaker.persona.portraitPreset,
    speaker.persona.accentColor,
    58,
  );
  const recipients =
    event.recipients.length > 0
      ? `<span class="tribunal-muted">→ ${escapeHtml(roleNames(hearing, event.recipients))}</span>`
      : '';
  const soundBars = courtroom?.isPlaying
    ? '<span class="tribunal-sound-bars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>'
    : '';
  return `<div class="tribunal-voice-dock" aria-label="${escapeHtml(t('tribunal.voiceDock.title'))}" style="--speaker-accent: ${accent}">
  <div class="tribunal-voice-avatar">${portrait}<span class="tribunal-voice-clock mono">${escapeHtml(formatHearingClock(event.timestamp, hearing?.startedAt))}</span></div>
  <div class="tribunal-voice-body">
    <div class="tribunal-voice-meta">
      <span class="tribunal-voice-kicker mono">${escapeHtml(t('tribunal.voiceDock.title'))}</span>
      <strong class="tribunal-voice-name">${escapeHtml(`${speaker.persona.displayName} · ${speaker.persona.titleFr}`)}</strong>
      ${recipients}
      <span class="tribunal-tag-badge mono" data-tag="${escapeHtml(event.tag)}">${escapeHtml(t(`tribunal.tag.${event.tag}`))}</span>
      ${soundBars}
    </div>
    <p class="tribunal-voice-quote">« ${escapeHtml(event.text)} »</p>
  </div>
  <div class="tribunal-voice-nav">
    <button type="button" class="tribunal-control" data-action="tribunal-step" data-delta="-1" aria-label="${escapeHtml(t('tribunal.playback.prev'))}">←</button>
    <button type="button" class="tribunal-control" data-action="tribunal-step" data-delta="1" aria-label="${escapeHtml(t('tribunal.playback.next'))}">→</button>
  </div>
</div>`;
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

function renderStageActions(state, t) {
  const is3d = state.mode !== '2d';
  const cameraButtons = is3d
    ? `<button type="button" class="tribunal-control" data-action="tribunal-toggle-orbit" aria-pressed="${state.autoOrbit ? 'true' : 'false'}">${escapeHtml(t('tribunal.camera.orbit'))}</button>
      <button type="button" class="tribunal-control" data-action="tribunal-reset-camera">${escapeHtml(t('tribunal.camera.reset'))}</button>`
    : '';
  const nextMode = is3d ? '2d' : '3d';
  return `<div class="tribunal-camera-actions">
      ${cameraButtons}
      <button type="button" class="tribunal-control is-strong" data-action="tribunal-mode" data-mode="${nextMode}" aria-pressed="false">${escapeHtml(t(`tribunal.mode.${nextMode}`))}</button>
    </div>`;
}

function renderStage(state, t) {
  const hearing = state.hearing;
  const branch = hearing.sourceBranch
    ? `<span class="mono tribunal-muted">${escapeHtml(`${hearing.sourceBranch} → ${hearing.targetBranch}`)}</span>`
    : '';
  const reducedNote = state.reducedMotion
    ? `<span class="tribunal-muted">${escapeHtml(t('tribunal.reducedMotion.note'))}</span>`
    : '';
  const scene =
    state.mode === '2d'
      ? renderSchematic2D(hearing, state.selectedRole, t)
      : '<canvas id="tribunal-canvas" class="tribunal-canvas" width="960" height="520"></canvas>';
  return `<section class="tribunal-stage" aria-label="${escapeHtml(hearing.title)}">
  <div class="tribunal-stage-head">
    <div class="tribunal-stage-pr"><span class="tribunal-pr-chip mono">${escapeHtml(referenceOf(hearing))}</span><span class="tribunal-stage-title">${escapeHtml(hearing.title)}</span>${branch}</div>
    ${renderStageActions(state, t)}
  </div>
  <div class="tribunal-scene">${scene}<div class="tribunal-stage-foot mono"><span>${escapeHtml(t('tribunal.camera.hint'))}${reducedNote ? ' · ' : ''}${reducedNote}</span><span>${escapeHtml(t('tribunal.stage.agents', { provider: hearing.providerLabel, count: hearing.roles.length }))}</span></div></div>
  ${renderVoiceDock(hearing, state.courtroom, t)}
</section>`;
}

function renderTranscriptPanel(hearing, courtroom, t) {
  const events = courtroom?.visibleEvents ?? [];
  if (events.length === 0) {
    return `<p class="tribunal-muted">${escapeHtml(t('tribunal.side.emptyTranscript'))}</p>`;
  }
  const roleMap = new Map((hearing?.roles ?? []).map((entry) => [entry.role, entry]));
  const items = events.map((event, index) => {
    const sender = roleMap.get(event.sender);
    const portrait = sender
      ? buildTribunalPortraitSvg(sender.persona.portraitPreset, sender.persona.accentColor, 36)
      : '';
    const active = courtroom?.activeEvent?.id === event.id;
    const accent = escapeHtml(sender?.persona.accentColor ?? 'var(--accent)');
    const recipients =
      event.recipients.length > 0
        ? ` <span class="tribunal-muted">→ ${escapeHtml(roleNames(hearing, event.recipients))}</span>`
        : '';
    return `<li class="tribunal-transcript-item${active ? ' is-active' : ''}" style="--speaker-accent: ${accent}">
  <button type="button" class="tribunal-transcript-btn" data-action="tribunal-select-event" data-index="${index}">
    <span class="tribunal-transcript-avatar">${portrait}</span>
    <span class="tribunal-transcript-content">
      <span class="tribunal-transcript-meta">
        <span><strong style="color: ${accent}">${escapeHtml(sender?.persona.displayName ?? event.sender)}</strong>${recipients}</span>
        <span class="mono tribunal-transcript-stamp">${escapeHtml(formatHearingClock(event.timestamp, hearing?.startedAt))} · ${escapeHtml(t(`tribunal.tag.${event.tag}`))}</span>
      </span>
      <span class="tribunal-transcript-text">« ${escapeHtml(event.text)} »</span>
    </span>
  </button>
</li>`;
  });
  return `<ol class="tribunal-transcript-list">${items.toReversed().join('')}</ol>`;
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
  const courtroom = state.courtroom;
  const transcriptLabel = `${t('tribunal.side.transcript')} (${courtroom?.eventIndex ?? 0}/${courtroom?.eventCount ?? 0})`;
  const selected =
    (state.hearing?.roles ?? []).find((entry) => entry.role === state.selectedRole) ??
    state.hearing?.roles?.[0] ??
    null;
  const dossierLabel = selected
    ? `<span class="tribunal-role-dot" style="background: ${escapeHtml(selected.persona.accentColor)}" aria-hidden="true"></span>${escapeHtml(`${t('tribunal.side.dossier')} · ${selected.persona.displayName}`)}`
    : escapeHtml(t('tribunal.side.dossier'));
  return `<aside class="tribunal-side-panel">
  <div class="tribunal-side-tabs" role="tablist">
    <button type="button" role="tab" class="tribunal-side-tab${isTranscript ? ' active' : ''}" aria-selected="${isTranscript ? 'true' : 'false'}" data-action="tribunal-side-tab" data-side-tab="transcript">${escapeHtml(transcriptLabel)}</button>
    <button type="button" role="tab" class="tribunal-side-tab${isTranscript ? '' : ' active'}" aria-selected="${isTranscript ? 'false' : 'true'}" data-action="tribunal-side-tab" data-side-tab="dossier">${dossierLabel}</button>
  </div>
  <div class="tribunal-side-body">
    ${isTranscript ? renderTranscriptPanel(state.hearing, courtroom, t) : renderAgentDossier(state.hearing, state.selectedRole, t)}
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
  ${renderStage(state, t)}
  ${renderSidePanel(state, t)}
</div>`;
}
