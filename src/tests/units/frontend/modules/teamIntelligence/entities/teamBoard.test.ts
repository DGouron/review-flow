import { describe, expect, it } from 'vitest';

import { createTeamBoard } from '@/frontend/modules/teamIntelligence/entities/teamBoard.js';
import {
  effectiveBusFactor,
  findDefectPattern,
  hasCycleTimeBreakdown,
  snippetActionOf,
} from '@/frontend/modules/teamIntelligence/entities/teamIntelligence.js';
import { ReviewQueueRowSummaryBuilder } from '@/tests/builders/frontend/reviewQueueRowSummary.builder.js';
import { TeamIntelligenceBuilder } from '@/tests/builders/frontend/teamIntelligence.builder.js';

const row = () => new ReviewQueueRowSummaryBuilder();

describe('createTeamBoard', () => {
  it('counts each author waiting work by lane, SLA breaches outside dormant and parked lanes', () => {
    const board = createTeamBoard(new TeamIntelligenceBuilder().build(), [
      row().inLane('fix').breachingSla().build(),
      row().inLane('approve').build(),
      row().inLane('dormant').breachingSla().build(),
      row().inLane('parked').breachingSla().build(),
      row().inLane('fix').byAuthor('hugo').build(),
    ]);

    expect(board.members[0]?.waiting).toEqual({ fix: 1, approve: 1, slaBreach: 1, dormant: 1 });
    expect(board.members[1]?.waiting).toEqual({ fix: 1, approve: 0, slaBreach: 0, dormant: 0 });
    expect(board.dormantCount).toBe(1);
    expect(board.slaBreachCount).toBe(1);
  });

  it('suggests support in the legacy order: overload, silo, SLA, dormant, pair offer, steady', () => {
    const suggestionOf = (
      overrides: Parameters<TeamIntelligenceBuilder['withContributor']>[0],
      rows = [row().byAuthor('hugo').withoutSla().inLane('review').build()],
    ) =>
      createTeamBoard(new TeamIntelligenceBuilder().withContributor(overrides).build(), rows)
        .members[0]?.supportSuggestion;

    expect(suggestionOf({ isOverloaded: true, primarySiloScope: 'api' })).toEqual({
      kind: 'overload',
    });
    expect(suggestionOf({ primarySiloScope: 'api' })).toEqual({ kind: 'silo', scope: 'api' });
    expect(suggestionOf({}, [row().byAuthor('hugo').breachingSla().build()])).toEqual({
      kind: 'sla',
      count: 1,
    });
    expect(suggestionOf({}, [row().byAuthor('hugo').inLane('dormant').build()])).toEqual({
      kind: 'dormant',
      count: 1,
    });
    expect(suggestionOf({})).toEqual({ kind: 'pairOffer', scope: 'checkout' });
    expect(suggestionOf({ suggestedCoReviewerScope: null })).toEqual({ kind: 'steady' });
  });

  it('flags a member who is overloaded or has ten dormant pull requests', () => {
    const tenDormant = row().byAuthor('hugo').inLane('dormant').buildMany(10);

    const flagged = createTeamBoard(new TeamIntelligenceBuilder().withContributor({}).build(), [
      ...tenDormant,
    ]);
    const calm = createTeamBoard(
      new TeamIntelligenceBuilder().withContributor({}).build(),
      tenDormant.slice(1),
    );

    expect(flagged.members[0]?.isFlagged).toBe(true);
    expect(calm.members[0]?.isFlagged).toBe(false);
  });
});

describe('team intelligence rules', () => {
  it('finds a defect pattern by id, null when unknown or nothing is loaded', () => {
    const intelligence = new TeamIntelligenceBuilder().build();

    expect(findDefectPattern(intelligence, 'security')?.id).toBe('security');
    expect(findDefectPattern(intelligence, 'logic')).toBeNull();
    expect(findDefectPattern(null, 'security')).toBeNull();
  });

  it('gives the snippet of a snippet action, none for a budget action or an empty snippet', () => {
    const [security, oversized] = new TeamIntelligenceBuilder()
      .withOversizedPattern()
      .build().defectPatterns;
    const emptySnippet = security && {
      ...security,
      preventiveAction: { ...security.preventiveAction, snippet: '' },
    };

    expect(snippetActionOf(security ?? null)).toEqual({
      targetRelativePath: '.claude/rules/preventive-security-checklist.md',
      snippet: '# Checklist PR\n\n- [ ] Check auth\n',
    });
    expect(snippetActionOf(oversized ?? null)).toBeNull();
    expect(snippetActionOf(emptySnippet ?? null)).toBeNull();
    expect(snippetActionOf(null)).toBeNull();
  });

  it('has a cycle-time breakdown only with enough data', () => {
    expect(hasCycleTimeBreakdown(new TeamIntelligenceBuilder().build().cycleTime)).toBe(true);
    expect(
      hasCycleTimeBreakdown(
        new TeamIntelligenceBuilder().withNotEnoughCycleData().build().cycleTime,
      ),
    ).toBe(false);
    expect(hasCycleTimeBreakdown(null)).toBe(false);
  });

  it('counts the paired co-reviewer in the bus factor', () => {
    const silo = new TeamIntelligenceBuilder().build().knowledgeSilos[0];
    const paired = new TeamIntelligenceBuilder()
      .withKnowledgeSilo({ hasActivePairing: true, pairedCoReviewer: 'hugo' })
      .build().knowledgeSilos[0];

    expect(silo && effectiveBusFactor(silo)).toBe(1);
    expect(paired && effectiveBusFactor(paired)).toBe(2);
  });
});
