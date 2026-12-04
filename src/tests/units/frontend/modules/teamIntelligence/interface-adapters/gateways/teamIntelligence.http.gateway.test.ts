import { describe, expect, it } from 'vitest';

import { TeamIntelligenceHttpGateway } from '@/frontend/modules/teamIntelligence/interface-adapters/gateways/teamIntelligence.http.gateway.js';
import { TeamIntelligencePayloadBuilder } from '@/tests/builders/frontend/teamIntelligencePayload.builder.js';
import { FakeHttpServer } from '@/tests/stubs/frontend/fakeHttpServer.stub.js';

const URL = '/api/team-intelligence?path=%2Frepos%2Fapi';

function gatewayAnswering(body: unknown, status = 200) {
  const server = new FakeHttpServer().answerJson('GET', URL, body, status);
  return new TeamIntelligenceHttpGateway(server.httpClient());
}

describe('TeamIntelligenceHttpGateway', () => {
  it('reads the team intelligence, server label keys without their teamIntel namespace', async () => {
    const payload = new TeamIntelligencePayloadBuilder().withOversizedPattern().build();

    const intelligence = await gatewayAnswering(payload).fetchTeamIntelligence('/repos/api');

    expect(intelligence.projectPath).toBe('/repos/api');
    expect(intelligence.cycleTime?.phases).toHaveLength(3);
    expect(intelligence.defectPatterns.map((pattern) => pattern.titleKey)).toEqual([
      'pattern.security',
      'pattern.oversized-pr',
    ]);
    expect(intelligence.defectPatterns[0]?.preventiveAction).toEqual({
      kind: 'snippet',
      labelKey: 'action.checklist',
      targetRelativePath: '.claude/rules/preventive-security-checklist.md',
      snippet: '# Checklist PR\n\n- [ ] Check auth <input>\n',
    });
    expect(intelligence.defectPatterns[1]?.preventiveAction).toEqual({
      kind: 'config-budget',
      labelKey: 'action.budget',
      suggestedMaxDiffLines: 600,
    });
    expect(intelligence.reviewLoad.reviewers[0]).toEqual({
      username: 'claire',
      reviewsLast7Days: 19,
      isOverloaded: true,
    });
    expect(intelligence.contributors).toHaveLength(2);
  });

  it('reads a JSON object without team data as an empty intelligence, like legacy', async () => {
    const intelligence = await gatewayAnswering(
      { error: 'Chemin du projet requis' },
      400,
    ).fetchTeamIntelligence('/repos/api');

    expect(intelligence).toEqual({
      projectPath: null,
      cycleTime: null,
      defectPatterns: [],
      knowledgeSilos: [],
      reviewLoad: { teamMedian: 0, reviewers: [] },
      contributors: [],
    });
  });

  it('defaults the missing contributor fields and keeps a label key outside the namespace', async () => {
    const payload = {
      defectPatterns: [
        {
          ...new TeamIntelligencePayloadBuilder().build().defectPatterns[0],
          titleKey: 'custom.title',
        },
      ],
      contributors: [{ username: 'lea', reviewsLast7Days: 'many', isOverloaded: 'yes' }],
    };

    const intelligence = await gatewayAnswering(payload).fetchTeamIntelligence('/repos/api');

    expect(intelligence.defectPatterns[0]?.titleKey).toBe('custom.title');
    expect(intelligence.contributors).toEqual([
      {
        username: 'lea',
        activeDomains: [],
        reviewsLast7Days: 0,
        isOverloaded: false,
        primarySiloScope: null,
        suggestedCoReviewerScope: null,
      },
    ]);
  });

  it('rejects an answer that is not a JSON object or a malformed entry', async () => {
    await expect(gatewayAnswering(null).fetchTeamIntelligence('/repos/api')).rejects.toThrow();
    await expect(
      gatewayAnswering({ defectPatterns: [{ id: 'security' }] }).fetchTeamIntelligence(
        '/repos/api',
      ),
    ).rejects.toThrow();
  });
});
