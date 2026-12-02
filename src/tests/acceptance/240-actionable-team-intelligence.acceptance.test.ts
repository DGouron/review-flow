import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import Fastify from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';

import { setLanguage, t } from '@/dashboard/modules/i18n.js';
import {
  buildTeamActionPlanMarkdown,
  renderPreventiveActionModalHtml,
} from '@/dashboard/modules/teamIntelligence.js';
import { buildTeamViewModel, renderTeamViewHtml } from '@/dashboard/modules/teamView.js';
import { teamIntelligenceRoutes } from '@/modules/statistics-insights/interface-adapters/controllers/http/teamIntelligence.routes.js';
import { FileSystemPreventiveActionFileGateway } from '@/modules/statistics-insights/interface-adapters/gateways/fileSystem/preventiveActionFile.fileSystem.gateway.js';
import { FileSystemTeamIntelligenceStateGateway } from '@/modules/statistics-insights/interface-adapters/gateways/fileSystem/teamIntelligenceState.fileSystem.gateway.js';
import { ApplyPreventiveActionUseCase } from '@/modules/statistics-insights/usecases/teamIntelligence/applyPreventiveAction.usecase.js';
import { GetTeamIntelligenceUseCase } from '@/modules/statistics-insights/usecases/teamIntelligence/getTeamIntelligence.usecase.js';
import { ToggleCoReviewerPairingUseCase } from '@/modules/statistics-insights/usecases/teamIntelligence/toggleCoReviewerPairing.usecase.js';
import { ProjectStatsBuilder, ReviewStatsBuilder } from '@/tests/builders/projectStats.builder.js';
import { ReviewEventBuilder } from '@/tests/builders/reviewEvent.builder.js';
import { MrTrackingDataBuilder, TrackedMrBuilder } from '@/tests/builders/trackedMr.builder.js';
import { createStubLogger } from '@/tests/stubs/logger.stub.js';
import { InMemoryReviewRequestTrackingGateway } from '@/tests/stubs/reviewRequestTracking.stub.js';
import { InMemoryStatsGateway } from '@/tests/stubs/stats.stub.js';

const NOW_ISO = '2026-11-30T12:00:00Z';
const NOW_MS = Date.parse(NOW_ISO);
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

function isoOffset(offsetMs: number): string {
  return new Date(NOW_MS + offsetMs).toISOString();
}

describe('SPEC-240 — Actionable, blameless team intelligence', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    setLanguage('en');
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  async function buildTestApp(options?: {
    projectPath?: string;
    slaTargetHours?: number;
    initialMaxDiffLines?: number | null;
  }) {
    const projectPath = options?.projectPath ?? mkdtempSync(join(tmpdir(), 'spec-240-'));
    tempDirs.push(projectPath);

    let maxDiffLines: number | null = options?.initialMaxDiffLines ?? 1200;
    const statsGateway = new InMemoryStatsGateway();
    const trackingGateway = new InMemoryReviewRequestTrackingGateway();
    const stateGateway = new FileSystemTeamIntelligenceStateGateway();
    const preventiveActionFileGateway = new FileSystemPreventiveActionFileGateway();

    const getTeamIntelligence = new GetTeamIntelligenceUseCase({
      statsGateway,
      trackingGateway,
      stateGateway,
      getReviewSla: () => ({ targetHours: options?.slaTargetHours ?? 24, warningPercent: 75 }),
      getMaxDiffLines: () => maxDiffLines,
      now: () => new Date(NOW_ISO),
    });

    const toggleCoReviewerPairing = new ToggleCoReviewerPairingUseCase({
      stateGateway,
      now: () => new Date(NOW_ISO),
    });

    const applyPreventiveAction = new ApplyPreventiveActionUseCase({
      stateGateway,
      preventiveActionFileGateway,
      updateProjectMaxDiffLines: (_path, value) => {
        maxDiffLines = value;
        return { ok: true, maxDiffLines: value };
      },
      now: () => new Date(NOW_ISO),
    });

    const app = Fastify();
    await app.register(teamIntelligenceRoutes, {
      getTeamIntelligence,
      toggleCoReviewerPairing,
      applyPreventiveAction,
      logger: createStubLogger(),
    });

    return {
      app,
      projectPath,
      statsGateway,
      trackingGateway,
      getMaxDiffLines: () => maxDiffLines,
    };
  }

  it('blameless default view: 20 completed reviews open on Flux & Blocages with cycle-time breakdown and top patterns, zero /10 scores or nicknames', async () => {
    setLanguage('fr');
    const { app, projectPath, statsGateway, trackingGateway } = await buildTestApp();

    const mrs = Array.from({ length: 20 }, (_, index) => {
      const mrNumber = 100 + index;
      const completedAt = isoOffset(-(index + 1) * DAY_MS);
      const completedMs = Date.parse(completedAt);
      const lastReviewAt = new Date(completedMs - 9 * HOUR_MS).toISOString();
      const firstReviewAt = new Date(completedMs - 23 * HOUR_MS).toISOString();
      const createdAt = new Date(completedMs - 41 * HOUR_MS).toISOString();
      return new TrackedMrBuilder()
        .withId(`github-acme/app-${mrNumber}`)
        .withMrNumber(mrNumber)
        .withTitle(`feat(checkout): improve flow #${mrNumber}`)
        .withState('merged')
        .withAuthor({ username: index % 2 === 0 ? 'alice' : 'bob', displayName: null })
        .withAssignment({ username: index < 15 ? 'claire' : 'hugo', assignedAt: createdAt })
        .withCreatedAt(createdAt)
        .withLastReviewAt(lastReviewAt)
        .withApprovedAt(completedAt)
        .withMergedAt(completedAt)
        .withTotalFollowups(1)
        .withReviews([
          new ReviewEventBuilder().withTimestamp(firstReviewAt).withBlocking(1).build(),
        ])
        .build();
    });

    const reviews = mrs.map((mr, index) =>
      new ReviewStatsBuilder()
        .withId(`rev-${index}`)
        .withMrNumber(mr.mrNumber)
        .withTimestamp(isoOffset(-(index + 1) * DAY_MS))
        .withBlocking(2)
        .withAssignedBy(mr.assignment.username)
        .withCategoryBreakdown({
          security: 1,
          logic: 1,
          performance: 0,
          typeSafety: 0,
          style: 0,
          dependencies: 0,
        })
        .build(),
    );

    trackingGateway.saveTracking(projectPath, new MrTrackingDataBuilder().withMrs(mrs).build());
    statsGateway.saveProjectStats(
      projectPath,
      new ProjectStatsBuilder().withAggregatedReviews(reviews).build(),
    );

    const response = await app.inject({
      method: 'GET',
      url: `/api/team-intelligence?path=${encodeURIComponent(projectPath)}`,
    });
    expect(response.statusCode).toBe(200);
    const payload = response.json();

    const model = buildTeamViewModel(payload, [], NOW_MS);
    const html = renderTeamViewHtml(model, t);

    expect(html).toContain('Flux &amp; Blocages');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('Entraide &amp; Charge');
    expect(html).toContain('Goulot n°1');
    expect(html).not.toMatch(/\/\s*10/);
    expect(html).not.toContain('open-developer');
    expect(html).not.toContain('The Quality Guardian');
    expect(html).not.toContain('Architect');
  });

  it('insufficient history: fewer than 3 completed PRs in last 30 days displays the exact French empty state', async () => {
    setLanguage('fr');
    const { app, projectPath, trackingGateway } = await buildTestApp();

    const mrs = [1, 2].map((index) =>
      new TrackedMrBuilder()
        .withId(`mr-${index}`)
        .withMrNumber(index)
        .withState('merged')
        .withCreatedAt(isoOffset(-3 * DAY_MS))
        .withLastReviewAt(isoOffset(-2 * DAY_MS))
        .withApprovedAt(isoOffset(-1 * DAY_MS))
        .withMergedAt(isoOffset(-1 * DAY_MS))
        .build(),
    );
    trackingGateway.saveTracking(projectPath, new MrTrackingDataBuilder().withMrs(mrs).build());

    const response = await app.inject({
      method: 'GET',
      url: `/api/team-intelligence?path=${encodeURIComponent(projectPath)}`,
    });
    expect(response.statusCode).toBe(200);
    const html = renderTeamViewHtml(buildTeamViewModel(response.json(), [], NOW_MS), t);

    expect(html).toContain(
      'Pas assez de pull requests terminées sur les 30 derniers jours pour analyser le cycle',
    );
  });

  it('bottleneck identification: 18h wait, 14h fix rounds, 9h final approval highlights Attente 1re review as Goulot n°1 (44%) with hors-SLA jump', async () => {
    setLanguage('fr');
    const { app, projectPath, trackingGateway } = await buildTestApp({ slaTargetHours: 24 });

    const mrs = [1, 2, 3].map((index) => {
      const completedMs = NOW_MS - index * DAY_MS;
      const lastReviewMs = completedMs - 9 * HOUR_MS;
      const firstReviewMs = lastReviewMs - 14 * HOUR_MS;
      const createdMs = firstReviewMs - 18 * HOUR_MS;
      return new TrackedMrBuilder()
        .withId(`mr-bn-${index}`)
        .withMrNumber(200 + index)
        .withTitle(`fix(checkout): bottleneck sample #${index}`)
        .withState('merged')
        .withCreatedAt(new Date(createdMs).toISOString())
        .withLastReviewAt(new Date(lastReviewMs).toISOString())
        .withApprovedAt(new Date(completedMs).toISOString())
        .withMergedAt(new Date(completedMs).toISOString())
        .withReviews([
          new ReviewEventBuilder().withTimestamp(new Date(firstReviewMs).toISOString()).build(),
        ])
        .build();
    });

    trackingGateway.saveTracking(projectPath, new MrTrackingDataBuilder().withMrs(mrs).build());

    const response = await app.inject({
      method: 'GET',
      url: `/api/team-intelligence?path=${encodeURIComponent(projectPath)}`,
    });
    const payload = response.json();

    expect(payload.cycleTime.primaryBottleneck).toBe('firstReviewWait');
    expect(payload.cycleTime.phases[0].sharePercent).toBe(44);

    const html = renderTeamViewHtml(
      buildTeamViewModel(
        payload,
        [{ lane: 'review', author: { username: 'alice' }, sla: { state: 'breach' } }],
        NOW_MS,
      ),
      t,
    );

    expect(html).toContain('Attente 1re review');
    expect(html).toContain('Goulot n°1');
    expect(html).toContain('44%');
    expect(html).toContain('data-action="jump-sla-breach"');
  });

  it('pattern scope jump, preventive action confirmation modal, repository snippet write, and budget quick-apply to 600 lines', async () => {
    setLanguage('fr');
    const { app, projectPath, statsGateway, trackingGateway, getMaxDiffLines } = await buildTestApp(
      { initialMaxDiffLines: 1200 },
    );

    const mrs = [1, 2, 3].map((index) =>
      new TrackedMrBuilder()
        .withId(`mr-pat-${index}`)
        .withMrNumber(300 + index)
        .withTitle(`feat(checkout): payment step #${index}`)
        .withState('merged')
        .withCreatedAt(isoOffset(-6 * DAY_MS))
        .withLastReviewAt(isoOffset(-4 * DAY_MS))
        .withApprovedAt(isoOffset(-2 * DAY_MS))
        .withMergedAt(isoOffset(-2 * DAY_MS))
        .withTotalFollowups(2)
        .build(),
    );
    const reviews = mrs.map((mr, index) =>
      new ReviewStatsBuilder()
        .withId(`pat-rev-${index}`)
        .withMrNumber(mr.mrNumber)
        .withTimestamp(isoOffset(-2 * DAY_MS))
        .withBlocking(3)
        .withAssignedBy('claire')
        .withDiffStats({ commitsCount: 5, additions: 700, deletions: 150 })
        .withCategoryBreakdown({
          security: 2,
          logic: 1,
          performance: 0,
          typeSafety: 0,
          style: 0,
          dependencies: 0,
        })
        .build(),
    );

    trackingGateway.saveTracking(projectPath, new MrTrackingDataBuilder().withMrs(mrs).build());
    statsGateway.saveProjectStats(
      projectPath,
      new ProjectStatsBuilder().withAggregatedReviews(reviews).build(),
    );

    const initialPayload = (
      await app.inject({
        method: 'GET',
        url: `/api/team-intelligence?path=${encodeURIComponent(projectPath)}`,
      })
    ).json();

    const model = buildTeamViewModel(initialPayload, [], NOW_MS);
    const html = renderTeamViewHtml(model, t);

    expect(html).toContain('data-action="jump-scope" data-scope="checkout"');
    expect(html).toContain('Générer checklist PR + règle d’audit');
    expect(html).toContain('Fixer le seuil projet à 600 lignes');

    const snippetPattern = initialPayload.defectPatterns.find(
      (pattern: { preventiveAction: { type: string } }) =>
        pattern.preventiveAction.type === 'snippet',
    );
    expect(snippetPattern).toBeDefined();

    const modalHtml = renderPreventiveActionModalHtml(snippetPattern, t);
    expect(modalHtml).toContain('Appliquer au dépôt');
    expect(modalHtml).toContain('data-action="confirm-apply-pattern"');

    const applySnippetResponse = await app.inject({
      method: 'POST',
      url: '/api/team-intelligence/actions/apply',
      payload: {
        path: projectPath,
        patternId: snippetPattern.id,
        actionType: 'snippet',
        targetRelativePath: snippetPattern.preventiveAction.targetRelativePath,
        content: snippetPattern.preventiveAction.snippet,
      },
    });
    expect(applySnippetResponse.statusCode).toBe(200);
    const writtenContent = readFileSync(
      join(projectPath, snippetPattern.preventiveAction.targetRelativePath),
      'utf-8',
    );
    expect(writtenContent).toContain('checkout');

    const applyBudgetResponse = await app.inject({
      method: 'POST',
      url: '/api/team-intelligence/actions/apply',
      payload: {
        path: projectPath,
        patternId: 'oversized-pr',
        actionType: 'config-budget',
        maxDiffLines: 600,
      },
    });
    expect(applyBudgetResponse.statusCode).toBe(200);
    expect(getMaxDiffLines()).toBe(600);

    const updatedPayload = (
      await app.inject({
        method: 'GET',
        url: `/api/team-intelligence?path=${encodeURIComponent(projectPath)}`,
      })
    ).json();
    const oversizedPattern = updatedPayload.defectPatterns.find(
      (pattern: { id: string }) => pattern.id === 'oversized-pr',
    );
    expect(oversizedPattern.applied).toBe(true);
  });

  it('knowledge silo detection, co-reviewer pairing, review-load overload flag, dormant hygiene callout, and Markdown action plan export', async () => {
    setLanguage('fr');
    const { app, projectPath, statsGateway, trackingGateway } = await buildTestApp();

    const checkoutMrs = Array.from({ length: 10 }, (_, index) =>
      new TrackedMrBuilder()
        .withId(`mr-silo-${index}`)
        .withMrNumber(400 + index)
        .withTitle(`feat(checkout): silo item #${index}`)
        .withState('merged')
        .withAuthor({ username: 'lucas', displayName: null })
        .withAssignment({
          username: index < 9 ? 'claire' : 'hugo',
          assignedAt: isoOffset(-3 * DAY_MS),
        })
        .withCreatedAt(isoOffset(-5 * DAY_MS))
        .withLastReviewAt(isoOffset(-3 * DAY_MS))
        .withApprovedAt(isoOffset(-2 * DAY_MS))
        .withMergedAt(isoOffset(-2 * DAY_MS))
        .build(),
    );

    const reviews = [
      ...checkoutMrs.map((mr, index) =>
        new ReviewStatsBuilder()
          .withId(`silo-rev-${index}`)
          .withMrNumber(mr.mrNumber)
          .withTimestamp(isoOffset(-2 * DAY_MS))
          .withBlocking(1)
          .withAssignedBy(index < 9 ? 'claire' : 'hugo')
          .withCategoryBreakdown({
            security: 0,
            logic: 1,
            performance: 0,
            typeSafety: 0,
            style: 0,
            dependencies: 0,
          })
          .build(),
      ),
      ...Array.from({ length: 10 }, (_, index) =>
        new ReviewStatsBuilder()
          .withId(`claire-extra-${index}`)
          .withMrNumber(500 + index)
          .withTimestamp(isoOffset(-1 * DAY_MS))
          .withBlocking(0)
          .withAssignedBy('claire')
          .build(),
      ),
      ...Array.from({ length: 5 }, (_, index) =>
        new ReviewStatsBuilder()
          .withId(`hugo-extra-${index}`)
          .withMrNumber(600 + index)
          .withTimestamp(isoOffset(-1 * DAY_MS))
          .withBlocking(0)
          .withAssignedBy('hugo')
          .build(),
      ),
      ...Array.from({ length: 6 }, (_, index) =>
        new ReviewStatsBuilder()
          .withId(`lea-extra-${index}`)
          .withMrNumber(700 + index)
          .withTimestamp(isoOffset(-1 * DAY_MS))
          .withBlocking(0)
          .withAssignedBy('lea')
          .build(),
      ),
    ];

    trackingGateway.saveTracking(
      projectPath,
      new MrTrackingDataBuilder().withMrs(checkoutMrs).build(),
    );
    statsGateway.saveProjectStats(
      projectPath,
      new ProjectStatsBuilder().withAggregatedReviews(reviews).build(),
    );

    const beforePairing = (
      await app.inject({
        method: 'GET',
        url: `/api/team-intelligence?path=${encodeURIComponent(projectPath)}`,
      })
    ).json();

    const checkoutSilo = beforePairing.knowledgeSilos.find(
      (silo: { scope: string }) => silo.scope === 'checkout',
    );
    expect(checkoutSilo.busFactor).toBe(1);
    expect(checkoutSilo.primaryReviewer).toBe('claire');

    const claireLoad = beforePairing.reviewLoad.reviewers.find(
      (entry: { username: string }) => entry.username === 'claire',
    );
    expect(claireLoad.reviewsLast7Days).toBe(19);
    expect(beforePairing.reviewLoad.teamMedian).toBe(6);
    expect(claireLoad.isOverloaded).toBe(true);

    const queueRows = [
      { lane: 'dormant', author: { username: 'lucas' }, sla: null },
      { lane: 'fix', author: { username: 'lucas' }, sla: { state: 'breach' } },
    ];
    const htmlBefore = renderTeamViewHtml(buildTeamViewModel(beforePairing, queueRows, NOW_MS), t);
    expect(htmlBefore).toContain('Bus factor 1');
    expect(htmlBefore).toContain('Associer @hugo');
    expect(htmlBefore).toContain('surchargé');
    expect(htmlBefore).toContain('data-action="jump-dormant-lane"');
    expect(htmlBefore).toContain('Piste d&#39;entraide');

    const pairResponse = await app.inject({
      method: 'PUT',
      url: '/api/team-intelligence/pairings',
      payload: { path: projectPath, scope: 'checkout', coReviewer: 'hugo' },
    });
    expect(pairResponse.statusCode).toBe(200);

    const afterPairing = (
      await app.inject({
        method: 'GET',
        url: `/api/team-intelligence?path=${encodeURIComponent(projectPath)}`,
      })
    ).json();
    const modelAfter = buildTeamViewModel(afterPairing, queueRows, NOW_MS);
    const htmlAfter = renderTeamViewHtml(modelAfter, t);
    expect(htmlAfter).toContain('Co-reviewer actif');

    const markdown = buildTeamActionPlanMarkdown(modelAfter, t);
    expect(markdown).toContain('checkout');
    expect(markdown).toContain('claire');
    expect(markdown).toContain('hugo');
    expect(markdown).toContain('Goulot');
  });
});
