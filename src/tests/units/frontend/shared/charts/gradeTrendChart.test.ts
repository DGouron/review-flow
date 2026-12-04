import type { TrendReviewEvent } from '@/frontend/shared/charts/gradeTrendChart.js';
import { gradeTrendScene, gradeTrendSeries } from '@/frontend/shared/charts/gradeTrendChart.js';
import type { QualityGrade } from '@/frontend/shared/quality/qualityGrade.js';
import { ReviewRecordBuilder } from '@/tests/builders/frontend/reviewRecord.builder.js';
import { commandsOf, pointsOf, textsOf } from '@/tests/helpers/frontend/canvasSceneQueries.js';

function judged(timestamp: string, grade: QualityGrade): TrendReviewEvent {
  return new ReviewRecordBuilder().at(timestamp).graded(grade).build();
}

function seriesOfDays(grades: QualityGrade[]) {
  return gradeTrendSeries(
    grades.map((grade, index) =>
      judged(new Date(Date.UTC(2026, 10, 2 + index, 12)).toISOString(), grade),
    ),
  );
}

describe('gradeTrendSeries', () => {
  it('keeps one chronological point per judged review while the history is short', () => {
    const series = gradeTrendSeries([
      judged('2026-11-03T10:00:00.000Z', 'D'),
      new ReviewRecordBuilder().at('2026-11-02T10:00:00.000Z').graded('A').asFollowup().build(),
      new ReviewRecordBuilder().at('2026-11-04T10:00:00.000Z').graded(null).build(),
    ]);

    expect(series).toEqual([
      { rank: 4, timestamp: '2026-11-02T10:00:00.000Z', type: 'followup' },
      { rank: 1, timestamp: '2026-11-03T10:00:00.000Z', type: 'review' },
    ]);
  });

  it('averages a history longer than 40 reviews per UTC week', () => {
    const mondayWeek = Array.from({ length: 30 }, (_, index) =>
      judged(
        `2026-11-02T${String(index % 24).padStart(2, '0')}:00:00.000Z`,
        index % 2 === 0 ? 'A' : 'C',
      ),
    );
    const nextWeek = Array.from({ length: 20 }, () => judged('2026-11-10T09:00:00.000Z', 'D'));

    expect(gradeTrendSeries([...nextWeek, ...mondayWeek])).toEqual([
      { rank: 3, timestamp: '2026-11-02T00:00:00.000Z', type: 'week' },
      { rank: 1, timestamp: '2026-11-09T00:00:00.000Z', type: 'week' },
    ]);
  });
});

describe('gradeTrendScene', () => {
  const chartOf = (grades: QualityGrade[]) => ({
    series: seriesOfDays(grades),
    targetGrade: 'B' as const,
    noDataMessage: 'Not enough data',
  });

  it('writes the no-data message when no review is judged', () => {
    expect(textsOf(gradeTrendScene(chartOf([]), 480))).toEqual(['Not enough data']);
  });

  it('places A on top and E at the bottom of the plot, the target grade dashed', () => {
    const scene = gradeTrendScene(chartOf(['A', 'E']), 480);

    expect(textsOf(scene).slice(0, 5)).toEqual(['A', 'B', 'C', 'D', 'E']);
    expect(pointsOf(scene)).toEqual([
      { x: 35, y: 20 },
      { x: 460, y: 150 },
    ]);
    expect(commandsOf(scene, 'lineDash')[0]).toEqual({ kind: 'lineDash', segments: [5, 4] });
  });

  it('colours follow-up reviews apart from reviews', () => {
    const scene = gradeTrendScene(
      {
        series: [
          { rank: 4, timestamp: '2026-11-02T12:00:00.000Z', type: 'followup' },
          { rank: 3, timestamp: '2026-11-03T12:00:00.000Z', type: 'review' },
        ],
        targetGrade: 'B',
        noDataMessage: '',
      },
      480,
    );

    const pointColours = commandsOf(scene, 'fillStyle')
      .map((command) => command.paint)
      .filter((paint) => paint === '#38bdf8' || paint === '#fbd38d');
    expect(pointColours).toEqual(['#38bdf8', '#fbd38d']);
  });

  it('adds a dotted moving average from the fifth review on', () => {
    expect(
      commandsOf(gradeTrendScene(chartOf(['A', 'B', 'C', 'D']), 480), 'lineDash'),
    ).toHaveLength(2);
    expect(
      commandsOf(gradeTrendScene(chartOf(['A', 'B', 'C', 'D', 'E']), 480), 'lineDash'),
    ).toEqual([
      { kind: 'lineDash', segments: [5, 4] },
      { kind: 'lineDash', segments: [] },
      { kind: 'lineDash', segments: [3, 3] },
      { kind: 'lineDash', segments: [] },
    ]);
  });

  it('labels about six dates, always the last one', () => {
    const labels = textsOf(gradeTrendScene(chartOf(Array(13).fill('B')), 480)).slice(5);

    expect(labels).toEqual(['2/11', '5/11', '8/11', '11/11', '14/11']);
  });

  it('centers a single review', () => {
    expect(pointsOf(gradeTrendScene(chartOf(['C']), 480))).toEqual([{ x: 247.5, y: 85 }]);
  });
});
