import { OverviewPayloadBuilder } from '@/tests/builders/frontend/overviewPayload.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import {
  settingsOverviewServer,
  startedSettingsOverviewPage,
} from '@/tests/helpers/frontend/settingsOverviewPage.js';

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
});
