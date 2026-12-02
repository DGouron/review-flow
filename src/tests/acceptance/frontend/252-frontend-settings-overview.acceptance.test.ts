import { OverviewPayloadBuilder } from '@/tests/builders/frontend/overviewPayload.builder.js';
import { RepositoryPayloadBuilder } from '@/tests/builders/frontend/repositoryPayload.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import {
  settingsOverviewServer,
  startedSettingsOverviewPage,
} from '@/tests/helpers/frontend/settingsOverviewPage.js';
import { eventInsideAction } from '@/tests/stubs/frontend/fakeRegionLookups.stub.js';

const API_REPOSITORY = '/api/repositories?localPath=%2Frepos%2Fapi';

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
});
