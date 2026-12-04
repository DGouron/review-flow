import type { HealthInput } from '@/frontend/modules/systemHealth/entities/systemHealth.js';
import { ConnectionIndicatorPresenter } from '@/frontend/modules/systemHealth/interface-adapters/presenters/connectionIndicator.presenter.js';
import { HealthPanelPresenter } from '@/frontend/modules/systemHealth/interface-adapters/presenters/healthPanel.presenter.js';
import { LoginNoticesPresenter } from '@/frontend/modules/systemHealth/interface-adapters/presenters/loginNotices.presenter.js';
import { systemHealthTranslations } from '@/frontend/modules/systemHealth/systemHealth.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';

function translator(language: Language = 'en') {
  return new DictionaryTranslator(language, [systemHealthTranslations]);
}

const INPUT: HealthInput = {
  aiEngine: { state: 'ok', detail: 'Claude Code 2.1' },
  platform: { platform: 'gitlab', state: 'ok', user: 'damien', message: null },
  connection: 'polling',
  worktrees: null,
  version: { current: '4.0.1', latest: '4.1.0', updateAvailable: true },
};

describe('HealthPanelPresenter', () => {
  it('summarizes the worktree pool on its line, with the worktrees in error', () => {
    const worktrees = { activeCount: 2, totalSizeBytes: 780_976_128, degradedCount: 0 };

    const healthy = new HealthPanelPresenter(translator()).present({ ...INPUT, worktrees });
    const degraded = new HealthPanelPresenter(translator('fr')).present({
      ...INPUT,
      worktrees: { ...worktrees, degradedCount: 1 },
    });

    expect(healthy.lines[3]).toMatchObject({ tone: 'ok', value: '2 active · 744.8 MB' });
    expect(degraded.lines[3]).toMatchObject({
      tone: 'warn',
      value: '2 actifs · 744.8 MB · 1 en erreur',
    });
  });

  it('folds the services into the pill and lists every line', () => {
    const viewModel = new HealthPanelPresenter(translator()).present(INPUT);

    expect(viewModel.tone).toBe('warn');
    expect(viewModel.pillLabel).toBe('Needs attention');
    expect(viewModel.versionTag).toBe('v4.0.1');
    expect(viewModel.lines).toEqual([
      {
        tone: 'ok',
        label: 'AI Engine',
        value: 'Claude Code 2.1',
        valueClassName: 'health-line-value',
      },
      {
        tone: 'ok',
        label: 'GitLab CLI',
        value: 'Authenticated · @damien',
        valueClassName: 'health-line-value',
      },
      {
        tone: 'warn',
        label: 'Real-time',
        value: 'Polling every 5 s',
        valueClassName: 'health-line-value',
      },
      { tone: 'neutral', label: 'Worktrees', value: '', valueClassName: 'health-line-value' },
      {
        tone: 'warn',
        label: 'Version',
        value: 'v4.0.1 · 4.1.0 available',
        valueClassName: 'health-line-value tone-warn',
      },
    ]);
  });

  it('shows checking, failed checks and the missing project', () => {
    const viewModel = new HealthPanelPresenter(translator()).present({
      ...INPUT,
      aiEngine: { state: 'error', detail: null },
      platform: { platform: null, state: 'checking', user: null, message: null },
      version: { current: '4.0.1', latest: null, updateAvailable: false },
    });

    expect(viewModel.lines.map((line) => line.value)).toEqual([
      'Check error',
      'Open a project to check it',
      'Polling every 5 s',
      '',
      'v4.0.1 · Up to date',
    ]);
    expect(viewModel.lines[1].label).toBe('GitHub CLI');
  });

  it('shows a checking service and a platform refusal', () => {
    const viewModel = new HealthPanelPresenter(translator()).present({
      ...INPUT,
      aiEngine: { state: 'checking', detail: null },
      platform: {
        platform: 'github',
        state: 'error',
        user: null,
        message: 'Not authenticated to GitHub',
      },
    });

    expect(viewModel.pillLabel).toBe('Something is down');
    expect(viewModel.lines[0].value).toBe('Checking…');
    expect(viewModel.lines[1].value).toBe('Not authenticated to GitHub');
  });

  it('translates the panel in french', () => {
    const viewModel = new HealthPanelPresenter(translator('fr')).present(INPUT);

    expect(viewModel.pillLabel).toBe('À surveiller');
    expect(viewModel.title).toBe('Santé du système');
    expect(viewModel.recheckLabel).toBe('Revérifier');
    expect(viewModel.lines[4].value).toBe('v4.0.1 · 4.1.0 disponible');
  });
});

describe('ConnectionIndicatorPresenter', () => {
  it('names each connection mode with its dot', () => {
    const presenter = new ConnectionIndicatorPresenter(translator());

    expect(presenter.present('websocket')).toEqual({
      state: 'websocket',
      label: 'WebSocket connected',
      dotClassName: 'dot dot-ok',
    });
    expect(presenter.present('polling').dotClassName).toBe('dot dot-warn');
    expect(presenter.present('offline').label).toBe('Server unreachable');
    expect(new ConnectionIndicatorPresenter(translator('fr')).present('offline').label).toBe(
      'Serveur injoignable',
    );
  });
});

describe('LoginNoticesPresenter', () => {
  it('gives the GitLab install and webhook instructions', () => {
    const viewModel = new LoginNoticesPresenter(translator()).present('gitlab');

    expect(viewModel.platformTitle).toBe('GitLab CLI not authenticated');
    expect(viewModel.platformInstructions).toEqual({
      installTitle: '1. Install and authenticate glab:',
      installCommand: 'sudo apt install glab',
      loginCommand: 'glab auth login',
      webhookTitle: '2. Configure the GitLab webhook:',
      webhookPath: 'Settings → Webhooks → Add webhook',
      webhookUrlLabel: 'URL',
      webhookUrl: 'http://<your-server>:3847/webhooks/gitlab',
      webhookDetails: ['Trigger: Merge request events'],
      reload: 'Then reload this page.',
    });
  });

  it('gives the GitHub instructions in french, and a generic title without platform', () => {
    const github = new LoginNoticesPresenter(translator('fr')).present('github');
    const none = new LoginNoticesPresenter(translator()).present(null);

    expect(github.platformTitle).toBe('GitHub CLI non authentifié');
    expect(github.platformInstructions?.webhookUrlLabel).toBe('Payload URL');
    expect(github.platformInstructions?.webhookDetails).toEqual([
      'Content type: application/json',
      'Events: Pull requests',
    ]);
    expect(github.aiEngineTitle).toBe('Moteur IA indisponible');
    expect(none).toMatchObject({
      platformTitle: 'CLI not authenticated',
      platformTitleIsGeneric: true,
      platformInstructions: null,
    });
  });
});
