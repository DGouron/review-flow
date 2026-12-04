import type {
  GlobalSettingsViewModel,
  NoticeDialogViewModel,
  OptionViewModel,
  ProjectDialogViewModel,
  ProjectPanelViewModel,
  SelectFieldViewModel,
  SettingsDialogViewModel,
  SettingsTabViewModel,
  SlaImpactViewModel,
  SlaPanelViewModel,
  SlaPresetViewModel,
  TimeoutFieldViewModel,
} from '@/frontend/modules/settings/interface-adapters/viewModels/settingsDialog.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html, trustedHtml } from '@/frontend/shared/foundation/html.js';

const SLIDERS_ICON = trustedHtml(
  '<svg class="settings-modal__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/></svg>',
);

export function optionsView(options: readonly OptionViewModel[]): SafeHtml {
  return html`${options.map((option) => html`<option value="${option.value}"${option.selected ? html` selected` : null}>${option.label}</option>`)}`;
}

function fieldView(
  label: string,
  hint: string | null,
  control: SafeHtml,
  modifier: string = '',
): SafeHtml {
  return html`<label class="settings-modal__field${modifier}"${hint === null ? null : html` title="${hint}"`}><span class="settings-modal__label">${label}</span>${control}</label>`;
}

function selectFieldView(
  field: SelectFieldViewModel,
  attributes: SafeHtml,
  modifier: string = '',
): SafeHtml {
  return fieldView(
    field.label,
    field.hint,
    html`<select ${attributes}>${optionsView(field.options)}</select>`,
    modifier,
  );
}

function headerView(title: SafeHtml, closeLabel: string): SafeHtml {
  return html`<div class="settings-modal__header"><div class="settings-modal__heading">${SLIDERS_ICON}<h2 class="settings-modal__title" id="settings-modal-title">${title}</h2></div><button type="button" class="settings-modal__close" data-action="close-settings" aria-label="${closeLabel}">✕</button></div>`;
}

function triggerModeView(field: SelectFieldViewModel): SafeHtml {
  return selectFieldView(
    field,
    html`id="trigger-mode-select" class="settings-modal__select" data-action="change-trigger-mode"`,
  );
}

function timeoutView(field: TimeoutFieldViewModel): SafeHtml {
  return fieldView(
    field.label,
    null,
    html`<input id="review-timeout-input" class="settings-modal__input settings-modal__input--mono" type="number" step="5" value="${field.minutes}" min="${field.min}" max="${field.max}" data-action="change-review-timeout" />`,
  );
}

function interfaceLanguageView(field: SelectFieldViewModel): SafeHtml {
  return selectFieldView(
    field,
    html`id="settings-modal-ui-language" class="settings-modal__select" data-action="change-interface-language"`,
  );
}

export function slaPresetsView(presets: readonly SlaPresetViewModel[]): SafeHtml {
  return html`${presets.map((preset) => html`<button type="button" class="${preset.className}" data-action="choose-sla-preset" data-sla-preset="${preset.hours}">${preset.label}</button>`)}`;
}

function slaImpactView(title: string, impact: SlaImpactViewModel | null): SafeHtml | null {
  if (impact === null) return null;
  return html`<div class="settings-modal__impact"><span class="settings-modal__impact-label">${title}</span><span class="${impact.className}" data-sla-impact>${impact.label}</span></div>`;
}

function slaPanelView(sla: SlaPanelViewModel): SafeHtml {
  return html`
    <div class="settings-modal__section">
      <label class="settings-modal__heading-label" for="settings-sla-hours" title="${sla.targetHint}">${sla.targetLabel}</label>
      <div class="settings-modal__presets">${slaPresetsView(sla.preview.presets)}</div>
      <input id="settings-sla-hours" name="reviewSlaHours" type="range" min="${sla.minHours}" max="${sla.maxHours}" step="1" value="${sla.hours}" class="settings-modal__range" data-action="preview-sla" />
    </div>
    <div class="settings-modal__section settings-modal__section--compact">
      <div class="settings-modal__row">
        <label class="settings-modal__label" for="settings-sla-warning" title="${sla.warningHint}">${sla.warningLabel}</label>
        <output for="settings-sla-warning" class="settings-modal__value mono" data-sla-warning-output>${sla.preview.warningOutput}</output>
      </div>
      <input id="settings-sla-warning" name="reviewSlaWarningPercent" type="range" min="${sla.minPercent}" max="${sla.maxPercent}" step="1" value="${sla.warningPercent}" class="settings-modal__range settings-modal__range--warn" data-action="preview-sla" />
    </div>
    <div class="settings-modal__section settings-modal__section--divided">
      <div class="settings-modal__heading-label">${sla.dormantPolicyTitle}</div>
      ${selectFieldView(sla.dormantThreshold, html`name="dormantThresholdDays" class="settings-modal__select" data-action="preview-sla"`)}
    </div>${slaImpactView(sla.impactTitle, sla.preview.impact)}`;
}

function textInputView(
  field: { readonly label: string; readonly hint: string | null; readonly value: string },
  name: string,
): SafeHtml {
  return fieldView(
    field.label,
    field.hint,
    html`<input type="text" name="${name}" value="${field.value}" class="settings-modal__input settings-modal__input--mono" />`,
  );
}

function projectFieldsView(project: ProjectPanelViewModel): SafeHtml {
  const mono = 'settings-modal__input settings-modal__input--mono';
  return html`<div class="settings-modal__grid">${selectFieldView(project.provider, html`name="provider" class="settings-modal__select" data-action="choose-provider"`)}${selectFieldView(project.model, html`name="model" class="settings-modal__select settings-modal__input--mono" data-action="choose-model"`)}${selectFieldView(project.reviewMode, html`name="reviewMode" class="settings-modal__select"`, ' settings-modal__field--full')}${selectFieldView(project.reviewLanguage, html`name="language" class="settings-modal__select"`)}${triggerModeView(project.triggerMode)}${fieldView(project.maxConcurrentReviews.label, project.maxConcurrentReviews.hint, html`<input name="maxConcurrentReviews" type="number" value="${project.maxConcurrentReviews.value}" min="1" max="10" step="1" class="${mono}" />`)}${fieldView(project.maxDiffLines.label, project.maxDiffLines.hint, html`<input name="maxDiffLines" type="number" value="${project.maxDiffLines.value}" min="1" step="1" placeholder="${project.maxDiffLinesPlaceholder}" class="${mono}" />`)}${textInputView(project.reviewSkill, 'reviewSkill')}${textInputView(project.reviewFollowupSkill, 'reviewFollowupSkill')}${selectFieldView(project.defaultModel, html`name="defaultModel" class="settings-modal__select"`, ' settings-modal__field--legacy-hidden')}</div>`;
}

function advancedView(project: ProjectPanelViewModel): SafeHtml {
  return html`<details class="settings-modal__advanced"><summary class="settings-modal__advanced-toggle">${project.advancedTitle}</summary><div class="settings-modal__grid">${selectFieldView(project.qualityThreshold, html`name="qualityThreshold" class="settings-modal__select"`)}${fieldView(project.externalLink.label, null, html`<input type="url" name="externalLink" value="${project.externalLink.value}" placeholder="${project.externalLinkPlaceholder}" class="settings-modal__input" />`)}${timeoutView(project.reviewTimeout)}${interfaceLanguageView(project.interfaceLanguage)}</div></details>`;
}

function tabsView(tabs: readonly SettingsTabViewModel[]): SafeHtml {
  return html`<div class="settings-modal__tabs" role="tablist">${tabs.map((tab) => html`<button type="button" role="tab" class="${tab.className}" data-action="switch-settings-tab" data-settings-tab="${tab.key}" aria-selected="${tab.selected}">${tab.label}</button>`)}</div>`;
}

function panelView(tab: SettingsTabViewModel, content: SafeHtml): SafeHtml {
  return html`<div class="settings-modal__panel" data-settings-panel="${tab.key}"${tab.panelHidden ? html` hidden` : null}>${content}</div>`;
}

function projectDialogView(viewModel: ProjectDialogViewModel): SafeHtml {
  const [slaTab, projectTab] = viewModel.tabs;
  return html`<div class="settings-modal__shell">
      ${headerView(html`${viewModel.title} — <span class="settings-modal__project mono">${viewModel.projectName}</span>`, viewModel.closeLabel)}
      ${tabsView(viewModel.tabs)}
      <form class="settings-modal__form" method="dialog" data-action="save-settings">
        <div class="settings-modal__body">
          ${panelView(slaTab, slaPanelView(viewModel.sla))}
          ${panelView(projectTab, html`${projectFieldsView(viewModel.project)}${advancedView(viewModel.project)}`)}
        </div>
        <p class="settings-modal__error" aria-live="polite"></p>
        <div class="settings-modal__actions">
          <button type="button" class="settings-modal__cancel">${viewModel.closeLabel}</button>
          <button type="submit" class="settings-modal__submit">${viewModel.saveLabel}</button>
        </div>
      </form>
    </div>`;
}

function globalSettingsView(global: GlobalSettingsViewModel): SafeHtml {
  return html`<fieldset class="settings-modal__field settings-modal__global">
      <legend class="settings-modal__legend">${global.title}</legend>
      ${selectFieldView(global.model, html`id="model-select" class="settings-modal__select" data-action="change-review-model"`)}
      ${triggerModeView(global.triggerMode)}
      ${timeoutView(global.reviewTimeout)}
      ${interfaceLanguageView(global.interfaceLanguage)}
    </fieldset>`;
}

function noticeDialogView(viewModel: NoticeDialogViewModel): SafeHtml {
  return html`<div class="settings-modal__shell">
      ${headerView(html`${viewModel.title}`, viewModel.closeLabel)}
      <form class="settings-modal__form" method="dialog">
        <div class="settings-modal__body">
          <p class="${viewModel.noticeClassName}">${viewModel.message}</p>
          ${globalSettingsView(viewModel.global)}
        </div>
        <div class="settings-modal__actions">
          <button type="submit" class="settings-modal__cancel">${viewModel.closeLabel}</button>
        </div>
      </form>
    </div>`;
}

export function settingsDialogView(viewModel: SettingsDialogViewModel): SafeHtml {
  switch (viewModel.kind) {
    case 'project':
      return projectDialogView(viewModel);
    case 'notice':
      return noticeDialogView(viewModel);
  }
}
