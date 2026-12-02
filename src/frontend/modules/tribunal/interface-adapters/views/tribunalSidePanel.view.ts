import type {
  DossierRowViewModel,
  DossierViewModel,
  TranscriptItemViewModel,
  TranscriptViewModel,
  TribunalSidePanelViewModel,
} from '@/frontend/modules/tribunal/interface-adapters/viewModels/tribunalPage.viewModel.js';
import { tribunalPortraitView } from '@/frontend/modules/tribunal/interface-adapters/views/tribunalPortrait.view.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

function transcriptItemView(item: TranscriptItemViewModel): SafeHtml {
  const recipients = item.recipients
    ? html` <span class="tribunal-muted">${item.recipients}</span>`
    : '';
  return html`<li class="tribunal-transcript-item${item.isActive ? ' is-active' : ''}" style="--speaker-accent: ${item.accent}">
  <button type="button" class="tribunal-transcript-btn" data-action="tribunal-select-event" data-index="${item.index}">
    <span class="tribunal-transcript-avatar">${item.portrait ? tribunalPortraitView(item.portrait) : ''}</span>
    <span class="tribunal-transcript-content">
      <span class="tribunal-transcript-meta">
        <span><strong style="color: ${item.accent}">${item.sender}</strong>${recipients}</span>
        <span class="mono tribunal-transcript-stamp">${item.stamp}</span>
      </span>
      <span class="tribunal-transcript-text">${item.quote}</span>
    </span>
  </button>
</li>`;
}

function transcriptView(transcript: TranscriptViewModel): SafeHtml {
  switch (transcript.kind) {
    case 'empty':
      return html`<p class="tribunal-muted">${transcript.text}</p>`;
    case 'list':
      return html`<ol class="tribunal-transcript-list">${transcript.items.map(transcriptItemView)}</ol>`;
  }
}

function dossierRowView(row: DossierRowViewModel): SafeHtml {
  return html`<div><dt>${row.label}</dt><dd class="mono">${row.value}</dd></div>`;
}

function dossierView(dossier: DossierViewModel | null): SafeHtml | string {
  if (!dossier) return '';
  const statements =
    dossier.statements.length > 0
      ? html`<ul class="tribunal-dossier-statements">${dossier.statements.map((statement) => html`<li><span class="tribunal-tag-badge">${statement.tagLabel}</span> ${statement.text}</li>`)}</ul>`
      : html`<p class="view-subtitle">${dossier.noStatementsText}</p>`;
  return html`<div class="tribunal-dossier">
  <div class="tribunal-dossier-head">
    ${tribunalPortraitView(dossier.portrait)}
    <div>
      <h3>${dossier.name}</h3>
      <p class="view-subtitle">${dossier.tagline}</p>
      <span class="tribunal-status-pill is-${dossier.status}">${dossier.statusLabel}</span>
    </div>
  </div>
  <dl class="tribunal-dossier-grid">
    ${dossierRowView(dossier.engine)}
    ${dossierRowView(dossier.duration)}
    ${dossierRowView(dossier.tokens)}
    ${dossierRowView(dossier.tools)}
  </dl>
  <h4>${dossier.statementsTitle}</h4>
  ${statements}
</div>`;
}

/** Legacy `renderSidePanel`: transcript and dossier tabs. */
export function tribunalSidePanelView(panel: TribunalSidePanelViewModel): SafeHtml {
  const { transcriptTab, dossierTab } = panel;
  const dossierDot = dossierTab.dotColor
    ? html`<span class="tribunal-role-dot" style="background: ${dossierTab.dotColor}" aria-hidden="true"></span>`
    : '';
  const body =
    panel.body.kind === 'transcript'
      ? transcriptView(panel.body.transcript)
      : dossierView(panel.body.dossier);
  return html`<aside class="tribunal-side-panel">
  <div class="tribunal-side-tabs" role="tablist">
    <button type="button" role="tab" class="${transcriptTab.className}" aria-selected="${transcriptTab.isSelected ? 'true' : 'false'}" data-action="tribunal-side-tab" data-side-tab="transcript">${transcriptTab.label}</button>
    <button type="button" role="tab" class="${dossierTab.className}" aria-selected="${dossierTab.isSelected ? 'true' : 'false'}" data-action="tribunal-side-tab" data-side-tab="dossier">${dossierDot}${dossierTab.label}</button>
  </div>
  <div class="tribunal-side-body">
    ${body}
  </div>
</aside>`;
}
