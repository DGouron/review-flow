import type {
  HealthLineViewModel,
  HealthPanelViewModel,
  ManualUpdateViewModel,
  PlatformInstructionsViewModel,
  VersionUpdateButtonViewModel,
} from '@/frontend/modules/systemHealth/interface-adapters/viewModels/systemHealth.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

export function healthPillView(viewModel: HealthPanelViewModel): SafeHtml {
  return html`<span class="dot dot-${viewModel.tone}" aria-hidden="true"></span>${viewModel.pillLabel}`;
}

function healthLineView(line: HealthLineViewModel): SafeHtml {
  return html`<div class="health-line"><span class="dot dot-${line.tone}" aria-hidden="true"></span><span class="health-line-label">${line.label}</span><span class="${line.valueClassName}">${line.value}</span></div>`;
}

export function healthLinesView(viewModel: HealthPanelViewModel): SafeHtml {
  return html`${viewModel.lines.map(healthLineView)}`;
}

export function platformNoticeTitleView(title: string, isGeneric: boolean): SafeHtml {
  return isGeneric
    ? html`<i data-lucide="alert-triangle"></i> <span id="i18n-git-login-title">${title}</span>`
    : html`<i data-lucide="alert-triangle"></i> ${title}`;
}

export function platformInstructionsView(viewModel: PlatformInstructionsViewModel): SafeHtml {
  return html`
          <p><strong>${viewModel.installTitle}</strong></p>
          <p style="margin: 0.5rem 0;"><code>${viewModel.installCommand}</code></p>
          <p style="margin: 0.5rem 0;"><code>${viewModel.loginCommand}</code></p>
          <p style="margin-top: 1rem;"><strong>${viewModel.webhookTitle}</strong></p>
          <p style="margin: 0.5rem 0; font-size: 0.8rem;">${viewModel.webhookPath}</p>
          <p style="margin: 0.25rem 0; font-size: 0.8rem;">${viewModel.webhookUrlLabel}: <code>${viewModel.webhookUrl}</code></p>
          ${viewModel.webhookDetails.map((detail) => html`<p style="margin: 0.25rem 0; font-size: 0.8rem;">${detail}</p>`)}
          <p style="margin-top: 0.75rem; font-size: 0.75rem; color: #a1a1aa;">${viewModel.reload}</p>
        `;
}

export function versionUpdateButtonView(viewModel: VersionUpdateButtonViewModel): SafeHtml {
  return html`<button id="${viewModel.id}" class="btn btn-update"${viewModel.tooltip === null ? '' : html` title="${viewModel.tooltip}"`} data-default-label="${viewModel.defaultLabel}" data-action="${viewModel.action}"${viewModel.disabled ? html` disabled` : ''}>
    <i data-lucide="download"></i> <span>${viewModel.label}</span>
  </button>`;
}

export function manualUpdateView(viewModel: ManualUpdateViewModel): SafeHtml {
  return html`
        <div class="version-manual-dropdown">
          <p>${viewModel.instruction}</p>
          <div class="version-command-row">
            <code>${viewModel.command}</code>
            <button class="btn btn-icon btn-copy" title="${viewModel.copyLabel}" data-action="copy-update-command">
              <i data-lucide="copy"></i>
            </button>
          </div>
        </div>
      `;
}
