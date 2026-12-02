import { describe, expect, it } from 'vitest';

import type { TrackedMergeRequestSheet } from '@/frontend/modules/pullRequestDetail/entities/mergeRequestSheet.js';
import type { SheetReviewEvent } from '@/frontend/modules/pullRequestDetail/entities/trackedMergeRequest.js';
import { MergeRequestChartsPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/mergeRequestCharts.presenter.js';
import { pullRequestDetailTranslations } from '@/frontend/modules/pullRequestDetail/pullRequestDetail.translations.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import type { QualityGrade } from '@/frontend/shared/quality/qualityGrade.js';
import { commandsOf, textsOf } from '@/tests/helpers/frontend/canvasSceneQueries.js';

const NOW = Date.parse('2026-12-02T10:00:00.000Z');
const presenter = new MergeRequestChartsPresenter(
  new DictionaryTranslator('en', [pullRequestDetailTranslations]),
);

function review(
  timestamp: string,
  grade: QualityGrade | null,
  type: 'review' | 'followup' = 'review',
): SheetReviewEvent {
  return {
    type,
    timestamp,
    blocking: 0,
    outcome: { verdict: grade === null ? null : 'ready', grade },
    diffStats: null,
  };
}

function sheetWith(
  blocking: number,
  warnings: number,
  openThreads: number,
): TrackedMergeRequestSheet {
  return {
    id: 'gitlab-acme/api-42',
    sheetType: 'pending-fix',
    mrNumber: 42,
    platform: 'gitlab',
    title: 'feat(api): add login',
    url: null,
    project: 'acme/api',
    assignee: null,
    openThreads,
    totalReviews: 1,
    totalFollowups: 0,
    autoFollowup: true,
    totalDurationMilliseconds: null,
    totalBlocking: blocking,
    totalWarnings: warnings,
    sourceBranch: '',
    targetBranch: '',
    createdAt: null,
    lastReviewAt: null,
    latestOutcome: { verdict: null, grade: null },
    reviews: [],
  };
}

describe('merge request charts', () => {
  it('says there is no data when no review was graded', () => {
    const scene = presenter.gradeTimeline(
      {
        reviews: [review('2026-12-01T09:00:00.000Z', null)],
        targetGrade: 'B',
        nowMilliseconds: NOW,
      },
      460,
    );

    expect(textsOf(scene)).toEqual(['No data']);
    expect(commandsOf(scene, 'fillText')[0]).toMatchObject({ x: 230, y: 90 });
  });

  it('plots a single graded review in the middle with its date', () => {
    const scene = presenter.gradeTimeline(
      {
        reviews: [review('2026-12-02T09:30:00.000Z', 'A', 'followup')],
        targetGrade: 'B',
        nowMilliseconds: NOW,
      },
      460,
    );

    expect(textsOf(scene)).toEqual(['A', 'B', 'C', 'D', 'E', '30 min ago']);
    expect(commandsOf(scene, 'arc')).toEqual([
      { kind: 'arc', x: 237.5, y: 20, radius: 5, startAngle: 0, endAngle: Math.PI * 2 },
    ]);
    expect(commandsOf(scene, 'fillStyle').map((command) => command.paint)).toContain('#3b82f6');
    expect(commandsOf(scene, 'lineDash')).toEqual([
      { kind: 'lineDash', segments: [5, 4] },
      { kind: 'lineDash', segments: [] },
    ]);
  });

  it('plots graded reviews in time order with an area, a line and spaced date labels', () => {
    const reviews = [
      review('2026-12-02T09:00:00.000Z', 'B'),
      review('2026-12-02T07:00:00.000Z', 'D'),
      ...Array.from({ length: 10 }, (_, index) =>
        review(`2026-12-02T09:${10 + index}:00.000Z`, 'A', 'followup'),
      ),
    ];

    const scene = presenter.gradeTimeline({ reviews, targetGrade: 'C', nowMilliseconds: NOW }, 460);

    const points = commandsOf(scene, 'arc');
    expect(points).toHaveLength(12);
    expect(points[0]).toMatchObject({ x: 35, y: 20 + 125 - (1 / 4) * 125 });
    expect(points[11]).toMatchObject({ x: 440, y: 20 });
    expect(commandsOf(scene, 'closePath')).toHaveLength(1);
    expect(commandsOf(scene, 'lineJoin')).toEqual([{ kind: 'lineJoin', join: 'round' }]);
    expect(textsOf(scene).slice(5)).toEqual([
      '3h ago',
      '50 min ago',
      '48 min ago',
      '46 min ago',
      '44 min ago',
      '42 min ago',
      '41 min ago',
    ]);
  });

  it('says there is no issue when nothing is blocking, warned or resolved', () => {
    expect(textsOf(presenter.issuesBreakdown(sheetWith(0, 0, 2), 460))).toEqual(['No issues']);
  });

  it('clips a rounded bar split by blocking, warnings and resolved, with every label', () => {
    const scene = presenter.issuesBreakdown(sheetWith(2, 1, 0), 460);

    expect(commandsOf(scene, 'roundRect')).toEqual([
      { kind: 'roundRect', x: 20, y: 30, width: 420, height: 28, radius: 8 },
    ]);
    expect(commandsOf(scene, 'clip')).toHaveLength(1);
    expect(commandsOf(scene, 'fillRect').map((command) => command.width)).toEqual([210, 105, 105]);
    expect(textsOf(scene)).toEqual(['Blocking: 2', 'Warnings: 1', 'Resolved: 1']);
  });
});
