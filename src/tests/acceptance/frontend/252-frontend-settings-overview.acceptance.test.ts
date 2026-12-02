import { BudgetStatusPayloadBuilder } from '@/tests/builders/frontend/budgetStatusPayload.builder.js';
import { OverviewPayloadBuilder } from '@/tests/builders/frontend/overviewPayload.builder.js';
import { ProjectConfigPayloadBuilder } from '@/tests/builders/frontend/projectConfigPayload.builder.js';
import { RepositoryPayloadBuilder } from '@/tests/builders/frontend/repositoryPayload.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import {
  API_PROJECT_CONFIG,
  API_TOKEN_USAGE,
  settingsOverviewServer,
  startedSettingsOverviewPage,
} from '@/tests/helpers/frontend/settingsOverviewPage.js';
import { eventInsideAction, fieldEvent } from '@/tests/stubs/frontend/fakeRegionLookups.stub.js';
import { FakeKeyboardEvent } from '@/tests/stubs/frontend/fakeShellElement.stub.js';

const API_REPOSITORY = '/api/repositories?localPath=%2Frepos%2Fapi';
const OPEN_PROJECT = { 'review-flow-active-tab': '/repos/api' };

const VALID_FORM: Record<string, string> = {
  language: 'en',
  defaultModel: 'sonnet',
  provider: 'anthropic',
  model: 'sonnet-4',
  reviewSkill: 'review-front',
  reviewFollowupSkill: 'review-followup',
  externalLink: '',
  qualityThreshold: '',
  maxConcurrentReviews: '2',
  maxDiffLines: '',
  reviewMode: 'orchestrated',
  dormantThresholdDays: '30',
  reviewSlaHours: '48',
  reviewSlaWarningPercent: '75',
};

function typeInto(fields: Record<string, { value: string }>, values: Record<string, string>): void {
  for (const [field, value] of Object.entries(values)) fields[field].value = value;
}

function repositoriesAnswer(...names: string[]) {
  return { repositories: names.map((name) => new RepositoryPayloadBuilder().named(name).build()) };
}

describe('SPEC-252 frontend settings, project management, economics and overview', () => {
  describe('overview', () => {
    it('overview render: shows the active reviews, the project cards and the recent reviews', async () => {
      const server = settingsOverviewServer().answerJson(
        'GET',
        '/api/overview',
        new OverviewPayloadBuilder()
          .withActiveReview('api', 12)
          .withProjectCard('api')
          .withRecentReview('web', 'Add rate limiting')
          .build(),
      );

      const { overviewSection } = await startedSettingsOverviewPage({ server });

      expect(overviewSection.innerHTML).toContain('>Active reviews</h2>');
      expect(overviewSection.innerHTML).toContain('>MR #12</a>');
      expect(overviewSection.innerHTML).toContain('data-project-path="/repos/api"');
      expect(overviewSection.innerHTML).toContain('>12 reviews</span>');
      expect(overviewSection.innerHTML).toContain('>Add rate limiting</span>');
    });

    it('overview empty sections: falls back to the French empty messages', async () => {
      const server = settingsOverviewServer().answerJson('GET', '/api/overview', {});

      const { overviewSection } = await startedSettingsOverviewPage({ server });

      expect(overviewSection.innerHTML).toContain('Aucune review en cours');
      expect(overviewSection.innerHTML).toContain('Aucun projet configuré');
      expect(overviewSection.innerHTML).toContain('Aucune review récente');
    });

    it('overview realtime: fetches the overview again on each server state', async () => {
      const { server, realtimeClient } = await startedSettingsOverviewPage();
      const before = server.countOf('GET', '/api/overview');

      realtimeClient.emit({ type: 'state', activeReviews: [], recentReviews: [] });
      await flushPendingWork();

      expect(server.countOf('GET', '/api/overview')).toBeGreaterThan(before);
    });

    it('overview stale: leaves the section untouched when a project opened meanwhile', async () => {
      let answer: (response: Response) => void = () => {};
      const server = settingsOverviewServer().answer(
        'GET',
        '/api/overview',
        () => new Promise<Response>((resolve) => (answer = resolve)),
      );
      const { ports, overviewSection } = await startedSettingsOverviewPage({ server });

      ports.projectSelection.selectProject('/repos/api');
      answer(Response.json(new OverviewPayloadBuilder().withProjectCard('api').build()));
      await flushPendingWork();

      expect(overviewSection.innerHTML).toBe('');
    });

    it('overview card click: opens the project of the card', async () => {
      const server = settingsOverviewServer().answerJson(
        'GET',
        '/api/overview',
        new OverviewPayloadBuilder().withProjectCard('api').build(),
      );
      const { ports, overviewSection } = await startedSettingsOverviewPage({ server });

      overviewSection.clickAction('open-project-card', { projectPath: '/repos/api' });
      await flushPendingWork();

      expect(ports.projectSelection.current()).toMatchObject({
        kind: 'project',
        path: '/repos/api',
      });
    });

    it('overview external link: following the link opens no project', async () => {
      const server = settingsOverviewServer().answerJson(
        'GET',
        '/api/overview',
        new OverviewPayloadBuilder()
          .withProjectCard('api')
          .withExternalLinkOnLastCard('https://docs.example.com/api')
          .build(),
      );
      const { ports, overviewSection } = await startedSettingsOverviewPage({ server });

      overviewSection.clickAction('open-project-docs');

      expect(overviewSection.innerHTML).toContain('href="https://docs.example.com/api"');
      expect(ports.projectSelection.current()).toEqual({ kind: 'overview' });
    });
  });

  describe('project management', () => {
    it('manage toggle: opens the manage panel', async () => {
      const { management } = await startedSettingsOverviewPage();

      management.toggle.dispatch('click', null);

      expect(management.toggle.getAttribute('aria-expanded')).toBe('true');
      expect(management.panel.dataset.open).toBe('true');
      expect(management.panel.innerHTML).toContain(
        '<div class="manage-panel-inner" data-open="true">',
      );
      expect(management.panel.innerHTML).toContain('data-local-path="/repos/api"');
    });

    it('manage add invalid: refuses a relative path without asking the server', async () => {
      const { server, management } = await startedSettingsOverviewPage();
      management.pathInput.value = 'relative/path';

      management.panel.dispatchEvent(eventInsideAction('submit', { action: 'add-repository' }));
      await flushPendingWork();

      expect(management.errorMessage.textContent).toBe('Le chemin doit être absolu');
      expect(management.errorMessage.hidden).toBe(false);
      expect(server.countOf('POST', '/api/repositories')).toBe(0);
    });

    it('manage add: posts the trimmed path and hands the new list to the shell', async () => {
      const server = settingsOverviewServer().answerJson(
        'POST',
        '/api/repositories',
        repositoriesAnswer('api', 'web'),
      );
      const { ports, management } = await startedSettingsOverviewPage({ server });
      management.pathInput.value = ' /repos/web ';

      management.panel.dispatchEvent(eventInsideAction('submit', { action: 'add-repository' }));
      await flushPendingWork();

      expect(server.requests.at(-1)).toEqual({
        method: 'POST',
        url: '/api/repositories',
        body: { localPath: '/repos/web' },
      });
      expect(ports.repositories.current().map((repository) => repository.name)).toEqual([
        'api',
        'web',
      ]);
      expect(management.pathInput.value).toBe('');
    });

    it('manage add refused: shows the server error', async () => {
      const server = settingsOverviewServer().answerJson(
        'POST',
        '/api/repositories',
        { error: 'Projet déjà ajouté' },
        409,
      );
      const { management } = await startedSettingsOverviewPage({ server });
      management.pathInput.value = '/repos/api';

      management.panel.dispatchEvent(eventInsideAction('submit', { action: 'add-repository' }));
      await flushPendingWork();

      expect(management.errorMessage.textContent).toBe('Projet déjà ajouté');
    });

    it('manage remove open project: opens the overview and publishes the list 250 ms later', async () => {
      const server = settingsOverviewServer().answerJson('DELETE', API_REPOSITORY, {
        repositories: [],
      });
      const { ports, scheduler, management } = await startedSettingsOverviewPage({
        server,
        stored: { 'review-flow-active-tab': '/repos/api' },
      });

      management.panel.clickAction('delete', { localPath: '/repos/api' });
      await flushPendingWork();
      const beforeDelay = ports.repositories.current().length;
      scheduler.advanceBy(250);

      expect(management.apiRow.classList.contains('is-leaving')).toBe(true);
      expect(ports.projectSelection.current()).toEqual({ kind: 'overview' });
      expect(beforeDelay).toBe(1);
      expect(ports.repositories.current()).toEqual([]);
    });

    it('manage toggle row: disables the repository', async () => {
      const server = settingsOverviewServer().answerJson('PATCH', API_REPOSITORY, {
        repositories: [new RepositoryPayloadBuilder().named('api').disabled().build()],
      });
      const { ports, management } = await startedSettingsOverviewPage({ server });

      management.panel.clickAction('toggle', { localPath: '/repos/api', enabled: 'true' });
      await flushPendingWork();

      expect(server.requests.at(-1)).toEqual({
        method: 'PATCH',
        url: API_REPOSITORY,
        body: { enabled: false },
      });
      expect(ports.repositories.current()[0].enabled).toBe(false);
    });
  });

  describe('economics sheet', () => {
    it('economics open: opens the sheet and loads the token usage, the budget status and the limit', async () => {
      const { server, economics, shellPage } = await startedSettingsOverviewPage({
        stored: { 'review-flow-active-tab': '/repos/api' },
      });
      const before = server.countOf('GET', API_TOKEN_USAGE);

      shellPage.page.clickAction('open-economics');
      await flushPendingWork();

      expect(economics.sheet.classList.contains('open')).toBe(true);
      expect(economics.overlay.classList.contains('open')).toBe(true);
      expect(economics.body.styles.get('overflow')).toBe('hidden');
      expect(server.countOf('GET', API_TOKEN_USAGE)).toBe(before + 1);
      expect(server.countOf('GET', '/api/budget/status')).toBe(2);
      expect(server.countOf('GET', '/api/budget')).toBe(2);
    });

    it('economics token usage: counts the sessions and the tokens of the month', async () => {
      const { economics } = await startedSettingsOverviewPage({
        stored: { 'review-flow-active-tab': '/repos/api' },
      });

      expect(economics.tokenUsage.innerHTML).toContain(
        '<span class="token-usage-meta">3 sessions this month · 12.3k tokens</span>',
      );
    });

    it('economics close: closes the sheet on Escape', async () => {
      const { economics, shellPage } = await startedSettingsOverviewPage();
      shellPage.page.clickAction('open-economics');

      shellPage.page.dispatchEvent(new FakeKeyboardEvent('keydown', 'Escape'));

      expect(economics.sheet.classList.contains('open')).toBe(false);
      expect(economics.body.styles.get('overflow')).toBe('');
    });

    it('economics budget exceeded: shows the French error toast', async () => {
      const { realtimeClient, shellPage } = await startedSettingsOverviewPage();

      realtimeClient.emit({
        type: 'budget-exceeded',
        data: {
          mrNumber: 42,
          platform: 'gitlab',
          projectPath: '/repos/api',
          limitUsd: 10,
          consumedUsd: 12.5,
        },
      });

      expect(shellPage.regions.toasts.innerHTML).toContain(
        'Budget dépassé — review !42 bloquée (12.50$ / 10$)',
      );
      expect(shellPage.regions.toasts.innerHTML).toContain('error');
    });

    it('economics budget status: re-renders the tile on a realtime budget status', async () => {
      const { realtimeClient, economics } = await startedSettingsOverviewPage();

      realtimeClient.emit({
        type: 'budget-status',
        data: new BudgetStatusPayloadBuilder().exceeded().build(),
      });

      expect(economics.budgetTile.innerHTML).toContain('Budget exceeded');
      expect(economics.budgetTile.innerHTML).toContain('budget-gauge-fill--exceeded');
    });

    it('economics apply budget: posts the limit, says Saved and refreshes the tile', async () => {
      const server = settingsOverviewServer().answerJson('POST', '/api/budget', {
        success: true,
        limitUsd: 300,
      });
      const { economics } = await startedSettingsOverviewPage({ server });
      economics.slider.value = '300';
      economics.slider.dispatch('input', null);

      economics.applyButton.dispatch('click', null);
      await flushPendingWork();

      expect(economics.sliderValue.textContent).toBe('$300');
      expect(server.requests.find((request) => request.method === 'POST')?.body).toEqual({
        limitUsd: 300,
      });
      expect(economics.saveStatus.textContent).toBe('Saved');
      expect(economics.saveStatus.className).toBe('budget-slider-status budget-slider-status--ok');
      expect(server.countOf('GET', '/api/budget/status')).toBe(2);
    });

    it('economics header label: shows consumed over limit without cents', async () => {
      const { economics } = await startedSettingsOverviewPage();

      expect(economics.headerBudgetLabel.textContent).toBe('$12/$200');
      expect(economics.sliderValue.textContent).toBe('$200');
    });
  });

  describe('settings modal', () => {
    it('settings overview notice: explains a project is needed and offers the global settings', async () => {
      const { settings } = await startedSettingsOverviewPage();

      settings.openButton.dispatch('click', null);
      await flushPendingWork();

      expect(settings.dialog.open).toBe(true);
      expect(settings.dialog.innerHTML).toContain(
        '<p class="settings-modal__notice">Open a project to edit its settings.</p>',
      );
      expect(settings.dialog.innerHTML).toContain('id="model-select"');
    });

    it('settings open project: titles the dialog with the project and selects its SLA preset', async () => {
      const server = settingsOverviewServer().answerJson('GET', API_PROJECT_CONFIG, {
        success: true,
        config: new ProjectConfigPayloadBuilder().onGitlab().withReviewSlaHours(48).build(),
      });
      const { settings, shellPage } = await startedSettingsOverviewPage({
        server,
        stored: OPEN_PROJECT,
      });

      shellPage.page.clickAction('open-settings');
      await flushPendingWork();

      expect(settings.dialog.innerHTML).toContain(
        'Settings — <span class="settings-modal__project mono">api</span>',
      );
      expect(settings.dialog.innerHTML).toContain(
        'class="settings-modal__preset is-active" data-action="choose-sla-preset" data-sla-preset="48"',
      );
      expect(settings.dialog.innerHTML).not.toContain('data-sla-impact');
    });

    it('settings immediate impact: shows the breaches the review queue counts', async () => {
      const { settings, ports } = await startedSettingsOverviewPage({ stored: OPEN_PROJECT });
      ports.slaImpactPreview.provide((draft) => (draft.targetHours === 24 ? 3 : 0));

      settings.openButton.dispatch('click', null);
      await flushPendingWork();

      expect(settings.dialog.innerHTML).toContain(
        '<span class="settings-modal__impact-value mono is-breach" data-sla-impact>3 PRs past SLA</span>',
      );
    });

    it('settings refused: shows the server error as an error notice', async () => {
      const { settings, server } = await startedSettingsOverviewPage({ stored: OPEN_PROJECT });
      server.answerJson('GET', API_PROJECT_CONFIG, { success: false, error: 'Projet introuvable' });

      settings.openButton.dispatch('click', null);
      await flushPendingWork();

      expect(settings.dialog.innerHTML).toContain(
        '<p class="settings-modal__notice is-error">Projet introuvable</p>',
      );
    });

    it('settings preset: moves the SLA slider and the warning preview', async () => {
      const { settings } = await startedSettingsOverviewPage({ stored: OPEN_PROJECT });
      settings.openButton.dispatch('click', null);
      await flushPendingWork();
      typeInto(settings.formFields, VALID_FORM);

      settings.dialog.clickAction('choose-sla-preset', { slaPreset: '72' });

      expect(settings.formFields.reviewSlaHours.value).toBe('72');
      expect(settings.warningOutput.textContent).toBe('75% (54h)');
      expect(settings.presets.map((preset) => preset.className)).toContain(
        'settings-modal__preset is-active',
      );
    });

    it('settings save invalid: refuses an http link without asking the server', async () => {
      const { settings, server } = await startedSettingsOverviewPage({ stored: OPEN_PROJECT });
      settings.openButton.dispatch('click', null);
      await flushPendingWork();
      typeInto(settings.formFields, { ...VALID_FORM, externalLink: 'http://x' });

      settings.dialog.dispatchEvent(eventInsideAction('submit', { action: 'save-settings' }));
      await flushPendingWork();

      expect(settings.error.textContent).toBe('Le lien doit être en HTTPS');
      expect(server.countOf('PATCH', API_PROJECT_CONFIG)).toBe(0);
    });

    it('settings save: patches the config, hands it to the shell, closes and reloads the repositories', async () => {
      const savedConfig = new ProjectConfigPayloadBuilder()
        .onGitlab()
        .withReviewSlaHours(48)
        .build();
      const server = settingsOverviewServer().answerJson('PATCH', API_PROJECT_CONFIG, {
        success: true,
        config: savedConfig,
      });
      const { settings, ports, shellPage } = await startedSettingsOverviewPage({
        server,
        stored: OPEN_PROJECT,
      });
      settings.openButton.dispatch('click', null);
      await flushPendingWork();
      typeInto(settings.formFields, VALID_FORM);
      const repositoryReads = server.countOf('GET', '/api/repositories');

      settings.dialog.dispatchEvent(eventInsideAction('submit', { action: 'save-settings' }));
      await flushPendingWork();

      expect(server.requests.find((request) => request.method === 'PATCH')?.body).toEqual({
        language: 'en',
        defaultModel: 'sonnet',
        provider: 'anthropic',
        model: 'sonnet-4',
        reviewSkill: 'review-front',
        reviewFollowupSkill: 'review-followup',
        externalLink: '',
        qualityThreshold: null,
        maxConcurrentReviews: 2,
        maxDiffLines: null,
        dormantThresholdDays: 30,
        reviewSlaHours: 48,
        reviewSlaWarningPercent: 75,
        review: { mode: 'orchestrated' },
      });
      expect(ports.projectSelection.current()).toMatchObject({ status: 'loaded', origin: 'saved' });
      expect(shellPage.regions.projectSwitcher.slaLabel.textContent).toBe('48h');
      expect(settings.dialog.open).toBe(false);
      expect(server.countOf('GET', '/api/repositories')).toBe(repositoryReads + 1);
    });

    it('settings save refused: shows the server error', async () => {
      const server = settingsOverviewServer().answerJson(
        'PATCH',
        API_PROJECT_CONFIG,
        { error: 'Invalid' },
        400,
      );
      const { settings } = await startedSettingsOverviewPage({ server, stored: OPEN_PROJECT });
      settings.openButton.dispatch('click', null);
      await flushPendingWork();
      typeInto(settings.formFields, VALID_FORM);

      settings.dialog.dispatchEvent(eventInsideAction('submit', { action: 'save-settings' }));
      await flushPendingWork();

      expect(settings.error.textContent).toBe('Invalid');
      expect(settings.dialog.open).toBe(true);
    });

    it('settings global change: posts the trigger mode', async () => {
      const server = settingsOverviewServer().answerJson('POST', '/api/settings/triggerMode', {
        success: true,
        triggerMode: 'semi-auto',
      });
      const { settings } = await startedSettingsOverviewPage({ server });

      settings.dialog.dispatchEvent(fieldEvent('change', 'change-trigger-mode', 'semi-auto'));
      await flushPendingWork();

      expect(server.requests.at(-1)).toEqual({
        method: 'POST',
        url: '/api/settings/triggerMode',
        body: { triggerMode: 'semi-auto' },
      });
    });

    it('settings interface language: switches the page to French and keeps it on the server', async () => {
      const { settings, server, ports } = await startedSettingsOverviewPage();

      settings.dialog.dispatchEvent(fieldEvent('change', 'change-interface-language', 'fr'));
      await flushPendingWork();

      expect(ports.language.current()).toBe('fr');
      expect(server.requests.at(-1)).toEqual({
        method: 'POST',
        url: '/api/settings/language',
        body: { language: 'fr' },
      });
    });
  });
});
