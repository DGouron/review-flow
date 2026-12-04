import { DEFAULT_GLOBAL_REVIEW_SETTINGS } from '@/frontend/modules/settings/entities/globalReviewSettings.js';
import { projectSettingsFrom } from '@/frontend/modules/settings/entities/projectSettings.js';
import { SettingsDialogPresenter } from '@/frontend/modules/settings/interface-adapters/presenters/settingsDialog.presenter.js';
import { SlaPreviewPresenter } from '@/frontend/modules/settings/interface-adapters/presenters/slaPreview.presenter.js';
import { settingsDialogView } from '@/frontend/modules/settings/interface-adapters/views/settingsDialog.view.js';
import { settingsTranslations } from '@/frontend/modules/settings/settings.translations.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';

const translator = new DictionaryTranslator('en', [settingsTranslations]);
const presenter = new SettingsDialogPresenter(translator, new SlaPreviewPresenter(translator));

function projectMarkup(config: Readonly<Record<string, unknown>>, breachCount: number | null = 2) {
  const settings = projectSettingsFrom(config);
  return settingsDialogView(
    presenter.present({
      kind: 'project',
      projectName: 'api',
      settings,
      global: { ...DEFAULT_GLOBAL_REVIEW_SETTINGS, triggerMode: 'semi-auto' },
      preview: { targetHours: '24', warningPercent: 75, warningHours: 18, breachCount },
    }),
  ).toString();
}

describe('settingsDialogView', () => {
  it('renders the SLA tab: presets, sliders, dormant threshold and immediate impact', () => {
    const markup = projectMarkup({ dormantThresholdDays: 45 });

    expect(markup).toMatch(
      /<input id="settings-sla-hours" name="reviewSlaHours" type="range" min="4" max="120"/,
    );
    expect(markup).toContain('data-sla-warning-output>75% (18h)</output>');
    expect(markup).toContain('<option value="45" selected>45 days</option>');
    expect(markup).toContain(
      '<span class="settings-modal__impact-value mono is-breach" data-sla-impact>2 PRs past SLA</span>',
    );
    expect(markup).toContain(
      '<div class="settings-modal__panel" data-settings-panel="project" hidden>',
    );
  });

  it('leaves the impact out when no queue can tell', () => {
    expect(projectMarkup({}, null)).not.toContain('settings-modal__impact');
  });

  it('renders the project tab fields the form sends, with the actions the controller reads', () => {
    const markup = projectMarkup({ provider: 'anthropic', model: 'opus-4', maxDiffLines: 800 });

    expect(markup).toContain(
      '<form class="settings-modal__form" method="dialog" data-action="save-settings">',
    );
    expect(markup).toContain(
      'name="provider" class="settings-modal__select" data-action="choose-provider"',
    );
    expect(markup).toContain('<option value="opus-4" selected>opus-4</option>');
    expect(markup).toMatch(/<input name="maxDiffLines" type="number" value="800" min="1" step="1"/);
    expect(markup).toMatch(
      /<select id="trigger-mode-select"[^>]*>.*<option value="semi-auto" selected/s,
    );
    expect(markup.indexOf('name="language"')).toBeLessThan(
      markup.indexOf('id="trigger-mode-select"'),
    );
    expect(markup).toContain(
      '<label class="settings-modal__field settings-modal__field--legacy-hidden">',
    );
  });

  it('tucks quality threshold, external link, timeout and interface language into advanced settings', () => {
    const advanced = projectMarkup({}).split('<details class="settings-modal__advanced">')[1];

    for (const marker of [
      'name="qualityThreshold"',
      'name="externalLink"',
      'id="review-timeout-input"',
      'id="settings-modal-ui-language"',
    ]) {
      expect(advanced).toContain(marker);
    }
  });

  it('renders the notice dialog with the global review settings', () => {
    const markup = settingsDialogView(
      presenter.present({
        kind: 'notice',
        message: 'Projet introuvable',
        isError: true,
        global: DEFAULT_GLOBAL_REVIEW_SETTINGS,
      }),
    ).toString();

    expect(markup).toContain('<p class="settings-modal__notice is-error">Projet introuvable</p>');
    expect(markup).toContain('<legend class="settings-modal__legend">Reviews</legend>');
    expect(markup).toContain('<option value="opus" selected>Opus (powerful)</option>');
    expect(markup).toContain('<option value="en" selected>English</option>');
    expect(markup).toContain('<button type="submit" class="settings-modal__cancel">Close</button>');
  });
});
