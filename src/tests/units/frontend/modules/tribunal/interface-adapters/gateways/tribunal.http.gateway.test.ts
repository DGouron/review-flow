import { describe, expect, it } from 'vitest';

import { TribunalHttpGateway } from '@/frontend/modules/tribunal/interface-adapters/gateways/tribunal.http.gateway.js';
import {
  TribunalHearingSnapshotBuilder,
  TribunalProjectOverviewBuilder,
} from '@/tests/builders/tribunalHearing.builder.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';

const OVERVIEW_URL = '/api/tribunal?path=%2Frepos%2Fmy%20api';
const HEARING_URL = '/api/tribunal/gitlab%3Aacme%2Fapp%3A4918';

describe('Tribunal HTTP gateway', () => {
  it('reads the overview of a project, its path encoded', async () => {
    const server = new FakeHttpServer().answerJson(
      'GET',
      OVERVIEW_URL,
      new TribunalProjectOverviewBuilder().inSingleMode().build(),
    );

    const overview = await new TribunalHttpGateway(server.httpClient()).fetchOverview(
      '/repos/my api',
    );

    expect(overview).toEqual({
      reviewMode: 'single',
      hasActiveOrchestratedReview: true,
      defaultJobId: 'gitlab:acme/app:4918',
      hearings: [
        {
          jobId: 'gitlab:acme/app:4918',
          mergeRequestNumber: 4918,
          platform: 'gitlab',
          title: 'feat(checkout): resilient retry',
          isLive: true,
        },
      ],
    });
  });

  it('reads a hearing by its encoded job id, mapped to the module types', async () => {
    const server = new FakeHttpServer().answerJson(
      'GET',
      HEARING_URL,
      new TribunalHearingSnapshotBuilder().build(),
    );

    const hearing = await new TribunalHttpGateway(server.httpClient()).fetchHearing(
      'gitlab:acme/app:4918',
    );

    expect(hearing).toMatchObject({
      jobId: 'gitlab:acme/app:4918',
      mergeRequestNumber: 4918,
      isLive: true,
      activePhase: 'audit',
    });
    expect(hearing.roles).toHaveLength(7);
    expect(hearing.roles[0]).toMatchObject({
      role: 'greffe',
      durationMilliseconds: 30_000,
      persona: { displayName: 'Dave', badgeFr: 'Greffe', badgeEn: 'Clerk' },
    });
    expect(hearing.roles[0]).not.toHaveProperty('durationMs');
    expect(hearing.events[0]).toMatchObject({ sender: 'greffe', tag: 'DISPATCH' });
  });

  it('fails on a refused request', async () => {
    const server = new FakeHttpServer()
      .answerJson('GET', OVERVIEW_URL, { error: 'Projet inconnu ou désactivé' }, 400)
      .answerJson('GET', HEARING_URL, { error: 'Audience introuvable' }, 404);
    const gateway = new TribunalHttpGateway(server.httpClient());

    await expect(gateway.fetchOverview('/repos/my api')).rejects.toThrow(
      'Tribunal overview request failed: 400',
    );
    await expect(gateway.fetchHearing('gitlab:acme/app:4918')).rejects.toThrow(
      'Tribunal hearing request failed: 404',
    );
  });

  it('fails on a malformed payload', async () => {
    const server = new FakeHttpServer().answerJson('GET', HEARING_URL, { jobId: 'x' });

    await expect(
      new TribunalHttpGateway(server.httpClient()).fetchHearing('gitlab:acme/app:4918'),
    ).rejects.toThrow();
  });
});
