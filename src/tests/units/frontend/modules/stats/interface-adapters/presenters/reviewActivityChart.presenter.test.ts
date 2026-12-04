import { ReviewActivityChartPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/reviewActivityChart.presenter.js';
import { commandsOf, textsOf } from '@/tests/helpers/frontend/canvasSceneQueries.js';

function scene(timestamps: string[], width = 480) {
  return new ReviewActivityChartPresenter().present({
    timestamps,
    noDataMessage: 'Not enough data',
    width,
  });
}

const middayOf = (day: string): string => `${day}T12:00:00.000Z`;

describe('ReviewActivityChartPresenter', () => {
  it('writes the no-data message in the middle of an empty chart', () => {
    const empty = scene([]);

    expect(empty).toMatchObject({ width: 480, height: 180 });
    expect(commandsOf(empty, 'fillText')).toEqual([
      { kind: 'fillText', text: 'Not enough data', x: 240, y: 90 },
    ]);
  });

  it('draws one gradient bar per ISO week, labelled with its week, with its count on tall bars', () => {
    const weeks = scene([
      middayOf('2026-11-02'),
      middayOf('2026-11-03'),
      middayOf('2026-11-04'),
      middayOf('2026-11-10'),
    ]);

    expect(commandsOf(weeks, 'fill')).toHaveLength(2);
    expect(textsOf(weeks)).toEqual(['0', '1', '2', '3', '3', 'W45', '1', 'W46']);
  });

  it('keeps the last 12 weeks that had reviews', () => {
    const days = Array.from({ length: 15 }, (_, index) =>
      new Date(Date.UTC(2026, 0, 7 + index * 7, 12)).toISOString(),
    );

    const labels = textsOf(scene(days)).filter((text) => text.startsWith('W'));

    expect(labels).toHaveLength(12);
    expect(labels[0]).toBe('W05');
    expect(labels.at(-1)).toBe('W16');
  });

  it('spreads the bars over the plot width, at least 8 px wide', () => {
    const bars = commandsOf(scene([middayOf('2026-11-02')], 480), 'moveTo');

    expect(bars.at(-1)).toEqual({ kind: 'moveTo', x: 38, y: 150 });
  });
});
