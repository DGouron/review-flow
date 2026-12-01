import { afterEach, describe, expect, it } from 'vitest';

import { setLanguage } from '@/dashboard/modules/i18n.js';
import {
  buildSettingsViewModel,
  buildSlaImpactViewModel,
  formatSlaWarningValue,
  renderGlobalSettingsHtml,
  renderSettingsModalHtml,
  renderSettingsNoticeModalHtml,
  validateDormantThresholdDays,
  validateExternalLink,
  validateMaxDiffLines,
  validateQualityThreshold,
  extractFormPayload,
} from '@/dashboard/modules/settingsModal.js';

describe('settingsModal — buildSettingsViewModel', () => {
  it('populates the five editable fields plus projectName', () => {
    const viewModel = buildSettingsViewModel({
      config: {
        github: false,
        gitlab: true,
        defaultModel: 'opus',
        reviewSkill: 'review-back',
        reviewFollowupSkill: 'review-followup',
        language: 'en',
        retentionDays: 14,
        externalLink: 'https://notion.so/x',
      },
      projectName: 'A',
    });

    expect(viewModel.language).toBe('en');
    expect(viewModel.defaultModel).toBe('opus');
    expect(viewModel.reviewSkill).toBe('review-back');
    expect(viewModel.reviewFollowupSkill).toBe('review-followup');
    expect(viewModel.externalLink).toBe('https://notion.so/x');
    expect(viewModel.projectName).toBe('A');
  });

  it('exposes an empty externalLink when the config has no link', () => {
    const viewModel = buildSettingsViewModel({
      config: {
        github: false,
        gitlab: true,
        defaultModel: 'sonnet',
        reviewSkill: 'review-front',
        reviewFollowupSkill: 'review-followup',
        language: 'fr',
        retentionDays: 14,
      },
      projectName: 'B',
    });

    expect(viewModel.externalLink).toBe('');
  });

  it('falls back to "—" when projectName is missing', () => {
    const viewModel = buildSettingsViewModel({
      config: {
        github: false,
        gitlab: true,
        defaultModel: 'sonnet',
        reviewSkill: 'review-front',
        reviewFollowupSkill: 'review-followup',
        language: 'fr',
        retentionDays: 14,
      },
    });

    expect(viewModel.projectName).toBe('—');
  });
});

describe('settingsModal — renderSettingsModalHtml', () => {
  it('renders the review language as a select with the current language selected', () => {
    const html = renderSettingsModalHtml({
      language: 'fr',
      defaultModel: 'sonnet',
      reviewSkill: 'review-front',
      reviewFollowupSkill: 'review-followup',
      externalLink: '',
      qualityThreshold: '',
      maxConcurrentReviews: '2',
      maxDiffLines: '',
      projectName: 'A',
    });

    expect(html).toMatch(/<select[^>]+name="language"/);
    expect(html).toContain('<option value="fr" selected>Français</option>');
    expect(html).toContain('<option value="en">English</option>');
  });

  it('renders the three model options with the current value selected', () => {
    const html = renderSettingsModalHtml({
      language: 'en',
      defaultModel: 'opus',
      reviewSkill: 'review-back',
      reviewFollowupSkill: 'review-followup',
      externalLink: '',
      qualityThreshold: '',
      maxConcurrentReviews: '2',
      maxDiffLines: '',
      projectName: 'A',
    });

    expect(html).toMatch(/<option[^>]+value="haiku"/);
    expect(html).toMatch(/<option[^>]+value="sonnet"/);
    expect(html).toMatch(/<option[^>]+value="opus"[^>]+selected/);
  });

  it('renders the externalLink input pre-filled with the current value', () => {
    const html = renderSettingsModalHtml({
      language: 'fr',
      defaultModel: 'sonnet',
      reviewSkill: 'review-front',
      reviewFollowupSkill: 'review-followup',
      externalLink: 'https://notion.so/x',
      qualityThreshold: '',
      maxConcurrentReviews: '2',
      maxDiffLines: '',
      projectName: 'A',
    });

    expect(html).toContain('https://notion.so/x');
    expect(html).toMatch(/name="externalLink"/);
  });

  it('exposes a title with the project name', () => {
    const html = renderSettingsModalHtml({
      language: 'fr',
      defaultModel: 'sonnet',
      reviewSkill: 'review-front',
      reviewFollowupSkill: 'review-followup',
      externalLink: '',
      qualityThreshold: '',
      maxConcurrentReviews: '2',
      maxDiffLines: '',
      projectName: 'frontend',
    });

    expect(html).toContain('frontend');
    expect(html).toContain('settings-modal__title');
  });

  it('contains an error placeholder element for inline messages', () => {
    const html = renderSettingsModalHtml({
      language: 'fr',
      defaultModel: 'sonnet',
      reviewSkill: 'review-front',
      reviewFollowupSkill: 'review-followup',
      externalLink: '',
      qualityThreshold: '',
      maxConcurrentReviews: '2',
      maxDiffLines: '',
      projectName: 'A',
    });

    expect(html).toContain('settings-modal__error');
  });
});

describe('settingsModal — validateExternalLink', () => {
  it('accepts an empty string', () => {
    expect(validateExternalLink('')).toEqual({ ok: true });
  });

  it('accepts an https url', () => {
    expect(validateExternalLink('https://example.com')).toEqual({ ok: true });
  });

  it('rejects http with the French HTTPS message', () => {
    expect(validateExternalLink('http://example.com')).toEqual({
      ok: false,
      message: 'Le lien doit être en HTTPS',
    });
  });

  it('rejects javascript: with "URL invalide"', () => {
    expect(validateExternalLink('javascript:alert(1)')).toEqual({
      ok: false,
      message: 'URL invalide',
    });
  });

  it('rejects free text with "URL invalide"', () => {
    expect(validateExternalLink('not a url')).toEqual({
      ok: false,
      message: 'URL invalide',
    });
  });
});

describe('settingsModal — extractFormPayload', () => {
  it('returns the six whitelisted keys (incl. qualityThreshold) from a FormData-like object', () => {
    const fakeForm = new Map<string, string>([
      ['language', 'en'],
      ['defaultModel', 'sonnet'],
      ['reviewSkill', 'review-front'],
      ['reviewFollowupSkill', 'review-followup'],
      ['externalLink', 'https://notion.so/x'],
      ['qualityThreshold', 'B'],
      ['agents', '[{"name":"evil"}]'],
      ['retentionDays', '999'],
    ]);

    const payload = extractFormPayload(fakeForm);

    expect(Object.keys(payload).toSorted()).toEqual([
      'defaultModel',
      'externalLink',
      'language',
      'qualityThreshold',
      'reviewFollowupSkill',
      'reviewSkill',
    ]);
    expect(payload.language).toBe('en');
    expect(payload.externalLink).toBe('https://notion.so/x');
    expect(payload.qualityThreshold).toBe('B');
  });
});

describe('settingsModal — buildSettingsViewModel with qualityThreshold', () => {
  it('exposes qualityThreshold as a string when the config has a value', () => {
    const viewModel = buildSettingsViewModel({
      config: {
        github: false,
        gitlab: true,
        defaultModel: 'sonnet',
        reviewSkill: 'review-front',
        reviewFollowupSkill: 'review-followup',
        language: 'fr',
        retentionDays: 14,
        qualityThreshold: 'B',
      },
      projectName: 'A',
    });

    expect(viewModel.qualityThreshold).toBe('B');
  });

  it('exposes an empty qualityThreshold when the config has none', () => {
    const viewModel = buildSettingsViewModel({
      config: {
        github: false,
        gitlab: true,
        defaultModel: 'sonnet',
        reviewSkill: 'review-front',
        reviewFollowupSkill: 'review-followup',
        language: 'fr',
        retentionDays: 14,
      },
      projectName: 'A',
    });

    expect(viewModel.qualityThreshold).toBe('');
  });
});

describe('settingsModal — renderSettingsModalHtml renders qualityThreshold select', () => {
  const viewModelWith = (qualityThreshold: string) => ({
    language: 'fr' as const,
    defaultModel: 'sonnet' as const,
    reviewSkill: 'review-front',
    reviewFollowupSkill: 'review-followup',
    externalLink: '',
    qualityThreshold,
    maxConcurrentReviews: '2',
    maxDiffLines: '',
    projectName: 'A',
  });

  it('offers no threshold and every grade from A to E', () => {
    const html = renderSettingsModalHtml(viewModelWith(''));

    expect(html).toMatch(/<select[^>]+name="qualityThreshold"/);
    for (const grade of ['A', 'B', 'C', 'D', 'E']) {
      expect(html).toContain(`<option value="${grade}"`);
    }
    expect(html).toMatch(/<option value="" selected>/);
  });

  it('selects the current grade', () => {
    const html = renderSettingsModalHtml(viewModelWith('B'));

    expect(html).toMatch(/<option value="B" selected>/);
    expect(html).not.toMatch(/<option value="" selected>/);
  });
});

describe('settingsModal — validateQualityThreshold', () => {
  it('accepts an empty string (means clear)', () => {
    expect(validateQualityThreshold('')).toEqual({ ok: true });
  });

  it('accepts every grade from A to E', () => {
    for (const value of ['A', 'B', 'C', 'D', 'E']) {
      expect(validateQualityThreshold(value)).toEqual({ ok: true });
    }
  });

  it.each(['F', '7', 'b+'])('rejects %s', (value) => {
    expect(validateQualityThreshold(value)).toEqual({
      ok: false,
      message: 'Le seuil doit être une lettre de A à E',
    });
  });
});

describe('settingsModal — validateMaxDiffLines', () => {
  it('accepts an empty string (means clear)', () => {
    expect(validateMaxDiffLines('')).toEqual({ ok: true });
  });

  it('accepts positive integer values', () => {
    for (const value of ['1', '1500', '99999']) {
      expect(validateMaxDiffLines(value)).toEqual({ ok: true });
    }
  });

  it('rejects zero and negative values', () => {
    expect(validateMaxDiffLines('0').ok).toBe(false);
    expect(validateMaxDiffLines('-5').ok).toBe(false);
  });

  it('rejects non-integer values', () => {
    expect(validateMaxDiffLines('12.5').ok).toBe(false);
  });

  it('rejects non-numeric strings', () => {
    expect(validateMaxDiffLines('abc').ok).toBe(false);
  });
});

describe('settingsModal — renderSettingsModalHtml renders maxDiffLines input', () => {
  it('renders a number input pre-filled with the maxDiffLines value', () => {
    const viewModel = buildSettingsViewModel({
      config: {
        github: false,
        gitlab: true,
        defaultModel: 'sonnet',
        reviewSkill: 'review',
        reviewFollowupSkill: 'review-followup',
        language: 'fr',
        retentionDays: 14,
        maxDiffLines: 1500,
      },
      projectName: 'A',
    });

    const html = renderSettingsModalHtml(viewModel);

    expect(viewModel.maxDiffLines).toBe('1500');
    expect(html).toContain('name="maxDiffLines"');
    expect(html).toContain('value="1500"');
  });
});

describe('settingsModal — renderGlobalSettingsHtml', () => {
  const globalSettings = {
    model: 'sonnet',
    triggerMode: 'semi-auto',
    reviewTimeout: { minutes: 45, min: 5, max: 480 },
  };

  it('gathers model, trigger mode and timeout, the review settings that left the header', () => {
    const html = renderGlobalSettingsHtml(globalSettings);

    expect(html).toContain('id="model-select"');
    expect(html).toMatch(/<option value="sonnet" selected/);
    expect(html).toContain('id="trigger-mode-select"');
    expect(html).toMatch(/<option value="semi-auto" selected/);
    expect(html).toContain('id="review-timeout-input"');
    expect(html).toContain('value="45" min="5" max="480"');
  });

  it('speaks the dashboard language without "//" prefixes', () => {
    setLanguage('fr');
    const html = renderGlobalSettingsHtml(globalSettings);
    setLanguage('en');

    expect(html).toContain('Déclenchement');
    expect(html).not.toContain('//');
  });
});

describe('settingsModal — project title', () => {
  it('titles the dialog "Settings — <project>" with the project name in monospace', () => {
    const html = renderSettingsModalHtml({
      language: 'fr',
      defaultModel: 'sonnet',
      reviewSkill: 'review-front',
      reviewFollowupSkill: 'review-followup',
      externalLink: '',
      qualityThreshold: '',
      maxConcurrentReviews: '2',
      maxDiffLines: '',
      projectName: 'frontend',
    });

    expect(html).toContain('Settings — <span class="settings-modal__project mono">frontend</span>');
    expect(html).not.toContain('// SETTINGS');
  });
});

describe('settingsModal — review mode', () => {
  afterEach(() => {
    setLanguage('en');
  });

  const projectConfig = {
    github: false,
    gitlab: true,
    defaultModel: 'sonnet' as const,
    reviewSkill: 'review-front',
    reviewFollowupSkill: 'review-followup',
    language: 'fr' as const,
    retentionDays: 14,
  };

  it('exposes the configured review mode', () => {
    const viewModel = buildSettingsViewModel({
      config: { ...projectConfig, review: { mode: 'orchestrated' } },
      projectName: 'A',
    });

    expect(viewModel.reviewMode).toBe('orchestrated');
  });

  it('shows a project without review mode as a single-session review', () => {
    const viewModel = buildSettingsViewModel({ config: projectConfig, projectName: 'A' });

    expect(viewModel.reviewMode).toBe('single');
  });

  it('renders the two review modes with the current one selected', () => {
    setLanguage('fr');
    const viewModel = buildSettingsViewModel({
      config: { ...projectConfig, review: { mode: 'orchestrated' } },
      projectName: 'A',
    });

    const html = renderSettingsModalHtml(viewModel);

    expect(html).toMatch(/<select[^>]+name="reviewMode"/);
    expect(html).toContain('<option value="single">Session unique</option>');
    expect(html).toContain('<option value="orchestrated" selected>Orchestré (Tribunal)</option>');
  });

  it('extracts the chosen review mode from the form', () => {
    const payload = extractFormPayload(new Map([['reviewMode', 'orchestrated']]));

    expect(payload.reviewMode).toBe('orchestrated');
  });
});

describe('settingsModal — dormantThresholdDays', () => {
  it('defaults dormantThresholdDays to "30" when absent and preserves explicit allowed value', () => {
    const defaultVm = buildSettingsViewModel({
      config: {
        github: true,
        gitlab: false,
        defaultModel: 'sonnet',
        reviewSkill: 'review-front',
        reviewFollowupSkill: 'review-followup',
        language: 'fr',
        retentionDays: 14,
      },
      projectName: 'A',
    });
    expect(defaultVm.dormantThresholdDays).toBe('30');

    const customVm = buildSettingsViewModel({
      config: {
        github: true,
        gitlab: false,
        defaultModel: 'sonnet',
        reviewSkill: 'review-front',
        reviewFollowupSkill: 'review-followup',
        language: 'fr',
        retentionDays: 14,
        dormantThresholdDays: 14,
      },
      projectName: 'A',
    });
    expect(customVm.dormantThresholdDays).toBe('14');
    const html = renderSettingsModalHtml(customVm);
    expect(html).toMatch(/<select[^>]+name="dormantThresholdDays"/);
    expect(html).toContain('<option value="14" selected>');
    for (const days of ['14', '30', '45', '60']) {
      expect(html).toContain(`value="${days}"`);
    }
  });

  it('validates allowed dormantThresholdDays values and extracts it from form payload', () => {
    for (const value of ['14', '30', '45', '60']) {
      expect(validateDormantThresholdDays(value)).toEqual({ ok: true });
    }
    expect(validateDormantThresholdDays('21').ok).toBe(false);
    expect(validateDormantThresholdDays('abc').ok).toBe(false);

    const form = new Map([['dormantThresholdDays', '45']]);
    expect(extractFormPayload(form).dormantThresholdDays).toBe('45');
  });
});

describe('settingsModal — SLA tab', () => {
  afterEach(() => {
    setLanguage('en');
  });

  const slaViewModel = {
    language: 'fr' as const,
    defaultModel: 'sonnet' as const,
    reviewSkill: 'review-front',
    reviewFollowupSkill: 'review-followup',
    externalLink: '',
    qualityThreshold: '',
    maxConcurrentReviews: '2',
    maxDiffLines: '',
    reviewSlaHours: '24',
    reviewSlaWarningPercent: '75',
    projectName: 'A',
  };

  it('drives the SLA target with a 4h-120h slider under the five presets', () => {
    const html = renderSettingsModalHtml(slaViewModel);

    expect(html).toMatch(
      /<input[^>]+name="reviewSlaHours"[^>]+type="range"[^>]+min="4"[^>]+max="120"/,
    );
    expect(html).toContain('class="settings-modal__preset is-active" data-sla-preset="24"');
    expect(html.match(/data-sla-preset="/g)).toHaveLength(5);
  });

  it('drives the amber warning with a 50%-90% slider showing its value in hours', () => {
    const html = renderSettingsModalHtml(slaViewModel);

    expect(html).toMatch(
      /<input[^>]+name="reviewSlaWarningPercent"[^>]+type="range"[^>]+min="50"[^>]+max="90"/,
    );
    expect(html).toContain('data-sla-warning-output>75% (18h)</output>');
  });

  it('formats the warning threshold as a percentage and the hours it represents', () => {
    expect(formatSlaWarningValue(48, 75)).toBe('75% (36h)');
    expect(formatSlaWarningValue(10, 55)).toBe('55% (6h)');
  });

  it('previews how many pull requests breach the chosen SLA', () => {
    setLanguage('fr');
    const html = renderSettingsModalHtml(slaViewModel, { slaImpactCount: 3 });

    expect(html).toContain('Impact immédiat :');
    expect(html).toContain(
      'class="settings-modal__impact-value mono is-breach" data-sla-impact>3 PR hors SLA</span>',
    );
  });

  it('leaves the impact preview out when no queue is loaded', () => {
    const html = renderSettingsModalHtml(slaViewModel);

    expect(html).not.toContain('data-sla-impact');
  });

  it('tones the impact preview by breach count', () => {
    setLanguage('en');

    expect(buildSlaImpactViewModel(0)).toEqual({ label: '0 PRs past SLA', tone: 'ok' });
    expect(buildSlaImpactViewModel(4)).toEqual({ label: '4 PRs past SLA', tone: 'breach' });
  });

  it('translates the tab labels', () => {
    setLanguage('en');
    const html = renderSettingsModalHtml(slaViewModel);

    expect(html).toContain('>SLA &amp; Dormant PRs</button>');
    expect(html).toContain('>Project &amp; AI Engine</button>');
  });
});

describe('settingsModal — project tab', () => {
  const globalSettings = {
    model: 'sonnet',
    triggerMode: 'semi-auto',
    reviewTimeout: { minutes: 45, min: 5, max: 480 },
  };
  const projectViewModel = {
    language: 'en' as const,
    defaultModel: 'sonnet' as const,
    reviewSkill: 'review-front',
    reviewFollowupSkill: 'review-followup',
    externalLink: '',
    qualityThreshold: '',
    maxConcurrentReviews: '2',
    maxDiffLines: '',
    projectName: 'A',
  };

  it('places the trigger mode next to the review language', () => {
    const html = renderSettingsModalHtml(projectViewModel, { globalSettings });

    expect(html).toMatch(
      /<select id="trigger-mode-select"[^>]*>.*<option value="semi-auto" selected/s,
    );
    expect(html.indexOf('name="language"')).toBeLessThan(html.indexOf('id="trigger-mode-select"'));
  });

  it('accepts any whole line budget so the native form validation never blocks saving', () => {
    const html = renderSettingsModalHtml({ ...projectViewModel, maxDiffLines: '800' });

    expect(html).toMatch(/<input name="maxDiffLines"[^>]+min="1" step="1"/);
  });

  it('tucks quality threshold, external link, timeout and interface language into advanced settings', () => {
    const html = renderSettingsModalHtml(projectViewModel, { globalSettings });
    const advanced = html.slice(html.indexOf('<details class="settings-modal__advanced">'));

    for (const marker of [
      'name="qualityThreshold"',
      'name="externalLink"',
      'id="review-timeout-input"',
      'id="settings-modal-ui-language"',
    ]) {
      expect(advanced).toContain(marker);
    }
  });
});

describe('settingsModal — notice dialog', () => {
  it('wraps a notice and the shared review settings in the settings dialog chrome', () => {
    setLanguage('fr');
    const html = renderSettingsNoticeModalHtml({
      message: 'Ouvre un projet pour modifier ses réglages.',
      isError: false,
      globalSettings: {
        model: 'sonnet',
        triggerMode: 'full-auto',
        reviewTimeout: { minutes: 30, min: 5, max: 480 },
      },
    });
    setLanguage('en');

    expect(html).toContain('settings-modal__header');
    expect(html).toContain('Ouvre un projet pour modifier ses réglages.');
    expect(html).toContain('id="trigger-mode-select"');
    expect(html).toContain('data-action="close-settings"');
  });
});
