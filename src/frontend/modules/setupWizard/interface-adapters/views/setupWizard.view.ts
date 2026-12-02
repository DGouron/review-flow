import type {
  AnswerControlViewModel,
  AnswerFormViewModel,
  BannerViewModel,
  StepRowViewModel,
} from '@/frontend/modules/setupWizard/interface-adapters/viewModels/setupWizard.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

const CORNER_BRACKETS = html`<span class="setup-corner setup-corner--tl" aria-hidden="true"></span>
      <span class="setup-corner setup-corner--tr" aria-hidden="true"></span>
      <span class="setup-corner setup-corner--bl" aria-hidden="true"></span>
      <span class="setup-corner setup-corner--br" aria-hidden="true"></span>`;

export function plainTextView(text: string): SafeHtml {
  return html`${text}`;
}

function bannerView(banner: BannerViewModel): SafeHtml {
  switch (banner.kind) {
    case 'resume':
    case 'done':
      return html`<div class="setup-banner setup-banner--${banner.kind}" role="status">${banner.text}</div>`;
    case 'instructions':
      return html`<div class="setup-banner setup-banner--instructions" role="status"><div class="setup-banner-title">${banner.title}</div><ul>${banner.lines.map((line) => html`<li>${line}</li>`)}</ul></div>`;
    case 'warning':
      return html`<div class="setup-banner setup-banner--warning" role="status"><span class="setup-banner-title">${banner.title}</span> ${banner.message}</div>`;
  }
}

export function bannersView(banners: readonly BannerViewModel[]): SafeHtml {
  return html`${banners.map(bannerView)}`;
}

function answerControlView(control: AnswerControlViewModel): SafeHtml {
  switch (control.kind) {
    case 'text':
      return html`
      <input class="setup-form-input" type="text" name="value" autocomplete="off"${control.placeholder !== null && html` placeholder="${control.placeholder}"`}${control.value !== null && html` value="${control.value}"`} aria-label="${control.ariaLabel}">
      <button class="setup-form-submit btn btn-primary" type="submit">${control.submitLabel}</button>`;
    case 'confirm':
      return html`
      <button class="setup-form-confirm btn btn-primary" type="button" data-action="confirm-setup-prompt" data-confirm-value="true">${control.confirmLabel}</button>
      <button class="setup-form-cancel btn btn-secondary" type="button" data-action="confirm-setup-prompt" data-confirm-value="false">${control.cancelLabel}</button>`;
    case 'choice':
      return html`<div class="setup-form-choices" role="group">${control.options.map((option) => html`<button class="setup-form-choice btn btn-secondary" type="button" data-action="choose-setup-option" data-choice-value="${option.value}">${option.label}</button>`)}</div>`;
    case 'multiSelect':
      return html`
      <div class="setup-form-checkboxes" role="group">${control.options.map((option) => html`<label class="setup-form-option"><input class="setup-form-checkbox" type="checkbox" name="value" value="${option.value}"${option.checked && ' checked'}> ${option.label}</label>`)}</div>
      <button class="setup-form-submit btn btn-primary" type="submit">${control.submitLabel}</button>`;
  }
}

export function answerFormView(form: AnswerFormViewModel): SafeHtml {
  return html`
    <form class="setup-form" data-step-id="${form.stepId}" data-kind="${form.kind}" data-action="answer-setup-prompt">
      ${CORNER_BRACKETS}
      <div class="setup-form-label">${form.label}</div>
      <div class="setup-form-controls">${answerControlView(form.control)}</div>
      <div class="setup-form-error" role="alert"${form.errorHidden && ' hidden'}>${form.error}</div>
    </form>
  `;
}

/** Empty markup without a form, so `.setup-avatar-form:empty` hides the slot. */
export function avatarFormView(form: AnswerFormViewModel | null): SafeHtml {
  return html`${form && answerFormView(form)}`;
}

function stepRowView(row: StepRowViewModel): SafeHtml {
  return html`
    <li class="setup-step setup-step--${row.statusModifier}" data-step-id="${row.stepId}" data-status="${row.status}">
      ${CORNER_BRACKETS}
      <span class="setup-step-dot setup-step-dot--${row.statusModifier}" aria-hidden="true"></span>
      <div class="setup-step-body">
        <div class="setup-step-header">
          <span class="setup-step-label">${row.label}</span>
          <span class="setup-step-status" data-status="${row.status}">${row.statusLabel}</span>
        </div>
        ${row.message && html`<div class="setup-step-message">${row.message}</div>`}
        ${row.remediation && html`<div class="setup-step-remediation">${row.remediation}</div>`}
        ${row.form && answerFormView(row.form)}
      </div>
    </li>
  `;
}

export function stepRowsView(rows: readonly StepRowViewModel[]): SafeHtml {
  return html`${rows.map(stepRowView)}`;
}
