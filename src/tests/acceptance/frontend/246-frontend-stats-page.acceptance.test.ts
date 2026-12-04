import { ApiStatsReportPayloadBuilder } from '@/tests/builders/frontend/apiStatsReportPayload.builder.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';
import { FakeStatsServer, mountStatsPage } from '@/tests/helpers/frontend/statsPageHarness.js';
import { FakeToggleableElement } from '@/tests/stubs/frontend/fakeQueryableViewRoot.stub.js';

async function bootedPage(projectPath: string | null, server = new FakeStatsServer()) {
  const page = mountStatsPage({ projectPath, server });
  page.controller.mount(page.elements);
  await flushPendingWork();
  return page;
}

describe('SPEC-246 frontend stats page', () => {
  it('no project: asks to load a project', async () => {
    const { elements } = await bootedPage(null);

    expect(elements.content.innerHTML).toBe(
      '<div class="stats-empty">Load a project to see stats</div>',
    );
  });

  it('unknown project: says no statistics are available', async () => {
    const server = new FakeStatsServer();
    server.report = () =>
      Response.json(new ApiStatsReportPayloadBuilder().withoutSummary().build());

    const { elements } = await bootedPage('/repo', server);

    expect(elements.content.innerHTML).toBe(
      '<div class="stats-empty">No statistics available</div>',
    );
  });

  it('server down: says the stats could not be loaded', async () => {
    const server = new FakeStatsServer();
    server.report = () => {
      throw new TypeError('Failed to fetch');
    };

    const { elements } = await bootedPage('/repo', server);

    expect(elements.content.innerHTML).toBe('<div class="stats-empty">Error loading stats</div>');
  });

  it('french reader: writes the page in french and remembers the language', async () => {
    const server = new FakeStatsServer();
    server.settings = () => Response.json({ language: 'fr' });

    const { elements, browser, storageArea } = await bootedPage('/repo', server);

    expect(elements.backLabel.innerHTML).toBe('Retour au dashboard');
    expect(elements.recalculateLabel.innerHTML).toBe('Recalculer');
    expect(elements.currentViewLabel.innerHTML).toBe('Statistiques du projet');
    expect(browser.appliedLanguages).toEqual(['fr']);
    expect(storageArea.getItem('review-flow-language')).toBe('fr');
  });

  it('stored language: falls back to the browser copy when the server is unreachable', async () => {
    const server = new FakeStatsServer();
    server.settings = () => {
      throw new TypeError('Failed to fetch');
    };
    const page = mountStatsPage({ projectPath: '/repo', server });
    page.storageArea.setItem('review-flow-language', 'fr');
    page.storageArea.setItem('review-flow-text-size', 'xlarge');

    page.controller.mount(page.elements);
    await flushPendingWork();

    expect(page.elements.projectLabel.innerHTML).toBe('Projet');
    expect(page.browser.appliedTextSizes).toEqual(['xlarge']);
  });

  it('project selector: lists every project and selects the current one', async () => {
    const server = new FakeStatsServer();
    server.projects = () =>
      Response.json({
        projects: [
          { project: 'alpha', path: '/repo/a' },
          { project: 'beta', path: '/repo/b' },
        ],
      });

    const { elements } = await bootedPage('/repo/b', server);

    expect(elements.projectSelect.innerHTML).toBe(
      '<option value="/repo/a">alpha</option><option value="/repo/b" selected>beta</option>',
    );
  });

  it('switch project: navigates to the stats of the chosen project', async () => {
    const { elements, browser } = await bootedPage('/repo/b');

    elements.page.dispatch('change', {
      closest: () => ({ dataset: { action: 'switch-project' }, value: '/repo/a b' }),
    });

    expect(browser.navigations).toEqual(['/stats?path=%2Frepo%2Fa%20b']);
  });

  it('KPIs and period: groups figures and words the period in the reader language', async () => {
    const server = new FakeStatsServer();
    server.settings = () => Response.json({ language: 'fr' });

    const { elements } = await bootedPage('/repo', server);

    expect(elements.content.innerHTML).toContain('1 200');
    expect(elements.content.innerHTML).toContain('312 commits analysés');
    expect(elements.content.innerHTML).toContain(
      'Reviews du 12 févr. 2024 au 23 juin 2024 (132 jours)',
    );
    expect(elements.content.innerHTML).toContain(
      '19 reviews sur les 30 derniers jours contre 139 sur les 30 précédents (−86%)',
    );
  });

  it('trends: flags rising readiness as good news and a blocking "up" as bad news', async () => {
    const server = new FakeStatsServer();
    server.report = () =>
      Response.json(new ApiStatsReportPayloadBuilder().withTrend('up', 'up').build());

    const { elements } = await bootedPage('/repo', server);

    expect(elements.content.innerHTML).toContain('class="stats-trend is-good"');
    expect(elements.content.innerHTML).toContain('class="stats-trend is-bad"');
  });

  it('charts drawn: paints the three charts on the next frame, after the icons', async () => {
    const { browser } = await bootedPage('/repo');

    expect(browser.iconRefreshCount).toBe(2);
    expect(browser.paintCount('stats-activity')).toBe(0);

    browser.runFrames();

    expect(browser.paintCount('stats-activity')).toBe(1);
    expect(browser.paintCount('stats-score-trend')).toBe(1);
    expect(browser.paintCount('stats-reviews-per-month')).toBe(1);
  });

  it('no reviews: paints no chart', async () => {
    const server = new FakeStatsServer();
    server.report = () =>
      Response.json(new ApiStatsReportPayloadBuilder().withoutReviews().build());

    const { browser } = await bootedPage('/repo', server);
    browser.runFrames();

    expect(browser.paintCount('stats-activity')).toBe(0);
    expect(browser.paintCount('stats-score-trend')).toBe(0);
    expect(browser.paintCount('stats-reviews-per-month')).toBe(0);
  });

  it("filter: presses the developer chip and repaints only the grade trend with that developer's reviews", async () => {
    const { elements, browser } = await bootedPage('/repo');
    browser.runFrames();
    const allChip = new FakeToggleableElement({ 'data-dev': 'all', 'aria-pressed': 'true' }, [
      'stats-chip',
      'is-active',
    ]);
    const aliceChip = new FakeToggleableElement({ 'data-dev': 'alice', 'aria-pressed': 'false' });
    elements.content.place('.stats-chip', [allChip, aliceChip]);

    elements.page.clickAction('filter-score-trend', { dev: 'alice' });

    expect(aliceChip.classes.has('is-active')).toBe(true);
    expect(aliceChip.getAttribute('aria-pressed')).toBe('true');
    expect(allChip.classes.has('is-active')).toBe(false);
    expect(allChip.getAttribute('aria-pressed')).toBe('false');
    expect(browser.paintCount('stats-score-trend')).toBe(2);
    expect(browser.paintCount('stats-activity')).toBe(1);
    expect(browser.canvases.get('stats-score-trend')?.context.count('arc')).toBe(2);
  });

  it('resize: repaints every chart on the next frame', async () => {
    const { browser } = await bootedPage('/repo');
    browser.runFrames();

    browser.resize();
    browser.runFrames();

    expect(browser.paintCount('stats-activity')).toBe(2);
    expect(browser.paintCount('stats-score-trend')).toBe(2);
    expect(browser.paintCount('stats-reviews-per-month')).toBe(2);
  });

  it('recalculate: disables the button, asks for a backfill and reloads 1.5 s later', async () => {
    const { elements, browser, server, scheduler } = await bootedPage('/repo');

    elements.page.clickAction('recalculate-stats');
    expect(elements.recalculateButton.disabled).toBe(true);
    await flushPendingWork();
    scheduler.advanceBy(1499);
    expect(browser.reloadCount).toBe(0);
    scheduler.advanceBy(1);

    expect(server.requests.at(-1)).toEqual({
      url: '/api/stats/recalculate',
      method: 'POST',
      body: { path: '/repo', backfill: true },
    });
    expect(browser.reloadCount).toBe(1);
  });

  it('recalculate failure: enables the button again without reloading', async () => {
    const server = new FakeStatsServer();
    server.recalculate = () => Response.json({ error: 'boom' }, { status: 500 });
    const { elements, browser, scheduler } = await bootedPage('/repo', server);

    elements.page.clickAction('recalculate-stats');
    await flushPendingWork();
    scheduler.advanceBy(5000);

    expect(elements.recalculateButton.disabled).toBe(false);
    expect(browser.reloadCount).toBe(0);
  });

  it('escaping: escapes a reviewer name coming from the server', async () => {
    const server = new FakeStatsServer();
    server.report = () =>
      Response.json(new ApiStatsReportPayloadBuilder().withReviewer('<img src=x>').build());

    const { elements } = await bootedPage('/repo', server);

    expect(elements.content.innerHTML).toContain('&lt;img src=x&gt;');
    expect(elements.content.innerHTML).not.toContain('<img src=x>');
  });
});
