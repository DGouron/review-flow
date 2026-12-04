import { APP_SHELL_TRANSLATIONS, mountAppShell } from '@/frontend/main/appShell.main.js';
import { composeEconomics } from '@/frontend/modules/economics/economics.composition.js';
import { economicsTranslations } from '@/frontend/modules/economics/economics.translations.js';
import { composeOverview } from '@/frontend/modules/overview/overview.composition.js';
import { overviewTranslations } from '@/frontend/modules/overview/overview.translations.js';
import { composeProjectManagement } from '@/frontend/modules/projectManagement/projectManagement.composition.js';
import { projectManagementTranslations } from '@/frontend/modules/projectManagement/projectManagement.translations.js';
import { EDITABLE_FIELDS } from '@/frontend/modules/settings/entities/settingsForm.js';
import { composeSettings } from '@/frontend/modules/settings/settings.composition.js';
import { settingsTranslations } from '@/frontend/modules/settings/settings.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import type { ShellPorts } from '@/frontend/shared/shell/viewSlot.js';
import { BudgetStatusPayloadBuilder } from '@/tests/builders/frontend/budgetStatusPayload.builder.js';
import { OverviewPayloadBuilder } from '@/tests/builders/frontend/overviewPayload.builder.js';
import { ProjectConfigPayloadBuilder } from '@/tests/builders/frontend/projectConfigPayload.builder.js';
import { RepositoryPayloadBuilder } from '@/tests/builders/frontend/repositoryPayload.builder.js';
import { StatusPayloadBuilder } from '@/tests/builders/frontend/statusPayload.builder.js';
import { TokenUsageSummaryPayloadBuilder } from '@/tests/builders/frontend/tokenUsageSummaryPayload.builder.js';
import { fakeAppShellPage } from '@/tests/helpers/frontend/fakeAppShellPage.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';
import { FakeRealtimeClient } from '@/tests/stubs/frontend/fakeRealtimeClient.stub.js';
import { FakeFormField, FakeRegionLookups } from '@/tests/stubs/frontend/fakeRegionLookups.stub.js';
import { FakeShellElement } from '@/tests/stubs/frontend/fakeShellElement.stub.js';
import { InMemoryStorage } from '@/tests/stubs/frontend/inMemoryStorage.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';
import {
  CountingIconRenderer,
  RecordingClipboard,
  RecordingDesktopNotifier,
  RecordingPageControl,
  RecordingVisualEffects,
} from '@/tests/stubs/frontend/shellPorts.stub.js';

export const API_PROJECT_CONFIG = '/api/project-config?path=%2Frepos%2Fapi';
export const API_TOKEN_USAGE =
  '/api/token-usage/summary?projectPath=%2Frepos%2Fapi&since=2026-12-01T00%3A00%3A00.000Z';

/** The answers the shell needs to start, with one repository `api` and an empty overview. */
export function settingsOverviewServer(): FakeHttpServer {
  return new FakeHttpServer()
    .answerJson('GET', '/api/status', new StatusPayloadBuilder().build())
    .answerJson('GET', '/api/repositories', {
      repositories: [new RepositoryPayloadBuilder().named('api').build()],
    })
    .answerJson('GET', API_PROJECT_CONFIG, {
      success: true,
      config: new ProjectConfigPayloadBuilder().onGitlab().build(),
    })
    .answerJson('GET', '/api/settings', { language: null })
    .answerJson('POST', '/api/settings/language', { success: true })
    .answerJson('GET', '/api/ai-engine/status', { available: true, statusLabel: 'Claude Code' })
    .answerJson('GET', '/api/ai-engine/status?projectPath=%2Frepos%2Fapi', {
      available: true,
      statusLabel: 'Claude Code',
    })
    .answerJson('GET', '/api/gitlab/status', { available: true, authenticated: true })
    .answerJson('GET', '/api/overview', new OverviewPayloadBuilder().build())
    .answerJson('GET', '/api/logs', { logs: [] })
    .answerJson('GET', '/api/budget', { limitUsd: 200 })
    .answerJson('GET', '/api/budget/status', new BudgetStatusPayloadBuilder().build())
    .answerJson('GET', API_TOKEN_USAGE, new TokenUsageSummaryPayloadBuilder().build());
}

export type SettingsOverviewPageOptions = {
  readonly server?: FakeHttpServer;
  readonly stored?: Record<string, string>;
  readonly language?: Language;
};

/**
 * The real shell (`mountAppShell`) on a fake page, with the lot-252 modules mounted like their
 * view slots, on the same legacy containers.
 */
export async function startedSettingsOverviewPage(options: SettingsOverviewPageOptions = {}) {
  const server = options.server ?? settingsOverviewServer();
  const realtimeClient = new FakeRealtimeClient();
  const scheduler = new ManualScheduler();
  const translator = new DictionaryTranslator(options.language ?? 'en', [
    ...APP_SHELL_TRANSLATIONS,
    overviewTranslations,
    projectManagementTranslations,
    economicsTranslations,
    settingsTranslations,
  ]);
  const shellPage = fakeAppShellPage();
  const shell = mountAppShell(
    {
      httpClient: server.httpClient(),
      realtimeClient,
      scheduler,
      translator,
      storage: new InMemoryStorage(options.stored ?? {}),
      icons: new CountingIconRenderer(),
      pageControl: new RecordingPageControl(),
      clipboard: new RecordingClipboard(),
      desktopNotifier: new RecordingDesktopNotifier(),
      effects: new RecordingVisualEffects(),
    },
    shellPage.regions,
  );
  const ports: ShellPorts = shell.ports;
  const overviewSection = shellPage.regions.projectSwitcher.overviewSection;
  composeOverview({ ...ports }).mount(overviewSection);
  const management = fakeManagePanel();
  composeProjectManagement({ ...ports }).mount(management.regions);
  const economics = fakeEconomicsSheet(shellPage.page, shellPage.body);
  composeEconomics({ ...ports }).mount(economics.regions);
  const settings = fakeSettingsDialog(shellPage.page);
  composeSettings({ ...ports }).mount(settings.regions);
  shell.start();
  await flushPendingWork();
  return {
    settings,
    server,
    realtimeClient,
    scheduler,
    ports,
    shellPage,
    overviewSection,
    management,
    economics,
  };
}

function managedRow(localPath: string): FakeShellElement {
  const row = new FakeShellElement('manage-row');
  row.dataset.localPath = localPath;
  return row;
}

/** `#manage-projects-toggle`, `#manage-panel` and the parts of the rendered panel. */
function fakeManagePanel() {
  const toggle = new FakeShellElement('manage-projects-toggle');
  const panel = new FakeShellElement('manage-panel');
  const pathInput = new FakeFormField();
  const submit = new FakeShellElement('add-form-submit');
  const form = new FakeShellElement('add-form');
  const errorMessage = new FakeShellElement('add-form-error');
  errorMessage.hidden = true;
  const apiRow = managedRow('/repos/api');
  const lookups = new FakeRegionLookups()
    .placeFields('input.add-form-input', pathInput)
    .placeElements('button.add-form-submit', submit)
    .placeElements('form.add-form', form)
    .placeElements('[data-role="error-message"]', errorMessage)
    .placeElements('.manage-row', apiRow);
  return {
    regions: { toggle, panel, elements: lookups.elements, fields: lookups.fields },
    toggle,
    panel,
    pathInput,
    submit,
    form,
    errorMessage,
    apiRow,
  };
}

export class FakeSlider extends FakeShellElement {
  value = '200';
}

/** `#economics-sheet` and its parts, plus `#header-budget-label`; `page` and `body` come from the shell page. */
function fakeEconomicsSheet(page: FakeShellElement, body: FakeShellElement) {
  const regions = {
    page,
    body,
    overlay: new FakeShellElement('sheet-overlay'),
    sheet: new FakeShellElement('sheet-panel'),
    tokenUsage: new FakeShellElement('economics-panel-body'),
    budgetTile: new FakeShellElement(),
    headerBudgetLabel: new FakeShellElement('mono'),
    slider: new FakeSlider(),
    sliderValue: new FakeShellElement(),
    applyButton: new FakeShellElement('btn btn-primary'),
    saveStatus: new FakeShellElement('budget-slider-status'),
    sheetTitle: new FakeShellElement(),
    tokenUsageTitle: new FakeShellElement(),
    monthlyBudgetTitle: new FakeShellElement(),
    capLabel: new FakeShellElement(),
  };
  return { regions, ...regions };
}

export class FakeSettingsDialog extends FakeShellElement {
  open = false;

  showModal(): void {
    this.open = true;
  }

  close(): void {
    this.open = false;
  }
}

function elementWith(className: string, dataset: Record<string, string>): FakeShellElement {
  const element = new FakeShellElement(className);
  Object.assign(element.dataset, dataset);
  return element;
}

/**
 * `#settings-modal` and the parts of a rendered project dialog, as the browser would parse them:
 * the tests type into `formFields` like a reader would.
 */
export function fakeSettingsDialog(page: FakeShellElement) {
  const openButton = new FakeShellElement('btn');
  const dialog = new FakeSettingsDialog('settings-modal');
  const formFields = Object.fromEntries(
    EDITABLE_FIELDS.map((field) => [field, new FakeFormField()]),
  );
  const presets = ['12', '24', '48', '72', '120'].map((hours) =>
    elementWith('settings-modal__preset', { slaPreset: hours }),
  );
  const tabs = ['sla', 'project'].map((tab) =>
    elementWith('settings-modal__tab', { settingsTab: tab }),
  );
  const panels = ['sla', 'project'].map((panel) => elementWith('', { settingsPanel: panel }));
  const parts = {
    warningOutput: new FakeShellElement('settings-modal__value mono'),
    impact: new FakeShellElement('settings-modal__impact-value mono is-ok'),
    error: new FakeShellElement('settings-modal__error'),
    modelSelect: new FakeShellElement('settings-modal__select'),
    defaultModelSelect: new FakeShellElement('settings-modal__select'),
    timeoutField: new FakeFormField('30'),
  };
  const lookups = new FakeRegionLookups()
    .placeElements('[data-sla-preset]', ...presets)
    .placeElements('[data-sla-warning-output]', parts.warningOutput)
    .placeElements('[data-sla-impact]', parts.impact)
    .placeElements('.settings-modal__error', parts.error)
    .placeElements('[data-settings-tab]', ...tabs)
    .placeElements('[data-settings-panel]', ...panels)
    .placeElements('select[name="model"]', parts.modelSelect)
    .placeElements('select[name="defaultModel"]', parts.defaultModelSelect)
    .placeFields('#review-timeout-input', parts.timeoutField)
    .placeFields('input[name="reviewSlaHours"]', formFields.reviewSlaHours)
    .placeFields('input[name="reviewSlaWarningPercent"]', formFields.reviewSlaWarningPercent)
    .placeFields('select[name="dormantThresholdDays"]', formFields.dormantThresholdDays);
  for (const [field, input] of Object.entries(formFields)) {
    lookups.placeFields(`form.settings-modal__form [name="${field}"]`, input);
  }
  return {
    regions: { page, openButton, dialog, elements: lookups.elements, fields: lookups.fields },
    openButton,
    dialog,
    formFields,
    presets,
    tabs,
    panels,
    ...parts,
  };
}
