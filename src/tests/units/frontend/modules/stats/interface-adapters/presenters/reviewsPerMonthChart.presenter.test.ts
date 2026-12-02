import { ReviewsPerMonthChartPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/reviewsPerMonthChart.presenter.js';
import { commandsOf, pointsOf, textsOf } from '@/tests/helpers/frontend/canvasSceneQueries.js';

function scene(counts: number[], width = 480) {
  const months = counts.map((count, index) => ({
    month: `2026-${String(index + 1).padStart(2, '0')}`,
    count,
  }));
  return new ReviewsPerMonthChartPresenter().present({
    months,
    noDataMessage: 'Pas assez de données',
    width,
  });
}

describe('ReviewsPerMonthChartPresenter', () => {
  it('writes the no-data message when no month has reviews', () => {
    expect(commandsOf(scene([0, 0, 0]), 'fillText')).toEqual([
      { kind: 'fillText', text: 'Pas assez de données', x: 240, y: 90 },
    ]);
  });

  it('plots one point per month from the left to the right edge of the plot', () => {
    const points = pointsOf(scene([2, 0, 4]));

    expect(points.map((point) => point.x)).toEqual([35, 247.5, 460]);
    expect(points[1].y).toBe(150);
    expect(points[2].y).toBeCloseTo(20 + 130 - 130 / 1.15);
  });

  it('labels the value axis and each month', () => {
    expect(textsOf(scene([2, 0, 4]))).toEqual(['0', '1', '2', '3', '4', '01', '02', '03']);
  });

  it('shades the area under the curve and draws the curve', () => {
    const chart = scene([2, 0, 4]);

    expect(commandsOf(chart, 'bezierCurveTo')).toHaveLength(4);
    expect(commandsOf(chart, 'fillStyle')[1].paint).toMatchObject({ kind: 'linearGradient' });
  });

  it('centers a single month', () => {
    expect(pointsOf(scene([3]))[0].x).toBe(247.5);
  });
});
