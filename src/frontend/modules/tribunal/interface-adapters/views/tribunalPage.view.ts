import type {
  HearingOptionViewModel,
  PhaseButtonViewModel,
  PlaybackControlsViewModel,
  SingleModeBannerViewModel,
  TribunalHeaderViewModel,
  TribunalPageViewModel,
} from '@/frontend/modules/tribunal/interface-adapters/viewModels/tribunalPage.viewModel.js';
import { tribunalSidePanelView } from '@/frontend/modules/tribunal/interface-adapters/views/tribunalSidePanel.view.js';
import { tribunalStageView } from '@/frontend/modules/tribunal/interface-adapters/views/tribunalStage.view.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

function hearingOptionView(option: HearingOptionViewModel): SafeHtml {
  return html`<option value="${option.value}"${option.isSelected ? ' selected' : ''}>${option.label}</option>`;
}

function headerView(header: TribunalHeaderViewModel): SafeHtml {
  const liveDot = header.showsLiveDot
    ? html`<span class="tribunal-live-dot" aria-hidden="true"></span>`
    : '';
  const detailButton = header.detail
    ? html`<button type="button" class="view-header-button is-ember" data-action="open-history" data-mr-id="${header.detail.mergeRequestId}">${header.detail.label}</button>`
    : '';
  return html`<div class="view-header tribunal-header">
  <div class="view-header-text">
    <h2 class="tribunal-title">${liveDot}${header.title}</h2>
    <p class="view-header-subtitle">${header.subtitle}</p>
  </div>
  <div class="view-header-actions">
    <label class="tribunal-pr-select-wrap" for="tribunal-pr-select">
      <span class="tribunal-pr-label">${header.pullRequestLabel}</span>
      <select id="tribunal-pr-select" name="tribunalPr" class="tribunal-pr-select mono" data-action="tribunal-select-pr" aria-label="${header.selectorLabel}">${header.options.map(hearingOptionView)}</select>
    </label>
    ${detailButton}
  </div>
</div>`;
}

function bannerView(banner: SingleModeBannerViewModel | null): SafeHtml | string {
  if (!banner) return '';
  return html`<div class="card tribunal-single-banner">
  <span>${banner.text}</span>
  <button type="button" class="btn btn-primary" data-action="open-settings">${banner.settingsLabel}</button>
</div>`;
}

function phaseButtonView(phase: PhaseButtonViewModel): SafeHtml {
  return html`<button type="button" class="${phase.className}" data-action="tribunal-phase" data-phase="${phase.phase}" aria-pressed="${phase.isPressed ? 'true' : 'false'}"><span class="tribunal-phase-dot" aria-hidden="true"></span>${phase.label}</button>`;
}

function controlsBarView(
  phases: readonly PhaseButtonViewModel[],
  playback: PlaybackControlsViewModel,
): SafeHtml {
  return html`<div class="tribunal-controls-bar">
  <div class="tribunal-stepper" role="group">${phases.map(phaseButtonView)}</div>
  <div class="tribunal-playback">
    <button type="button" class="tribunal-control is-primary" data-action="tribunal-play-toggle"><i data-lucide="${playback.playIcon}" class=""></i>${playback.playLabel}</button>
    <button type="button" class="tribunal-control mono" data-action="tribunal-speed">${playback.speedLabel}</button>
    <button type="button" class="tribunal-control" data-action="tribunal-replay"><i data-lucide="rotate-ccw" class=""></i>${playback.replayLabel}</button>
  </div>
</div>`;
}

/** Legacy `renderTribunalViewHtml`: the content of `#tribunal-section`. */
export function tribunalPageView(page: TribunalPageViewModel): SafeHtml {
  if (page.kind === 'empty') {
    return html`${headerView(page.header)}
${bannerView(page.banner)}
<div class="card team-empty">${page.emptyText}</div>`;
  }
  return html`${headerView(page.header)}
${bannerView(page.banner)}
${controlsBarView(page.phases, page.playback)}
<div class="tribunal-workspace">
  ${tribunalStageView(page.stage)}
  ${tribunalSidePanelView(page.sidePanel)}
</div>`;
}
