import type { MonthlyVolume } from '@/frontend/modules/stats/entities/statsReport.js';
import type { CanvasScene } from '@/frontend/shared/charts/canvasScene.js';
import { CanvasSceneRecorder } from '@/frontend/shared/charts/canvasSceneRecorder.js';
import {
  CHART_COLORS,
  chartFrameOf,
  countScaleOf,
  recordAreaLine,
  recordAxisLabelStyle,
  recordCountGrid,
  recordNoDataMessage,
  recordPoint,
  xOfIndex,
} from '@/frontend/shared/charts/chartPrimitives.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';

export type ReviewsPerMonthChartInput = {
  readonly months: readonly MonthlyVolume[];
  readonly noDataMessage: string;
  readonly width: number;
};

/** Reviews per month over the trailing twelve months, already zero-filled by the server. */
export class ReviewsPerMonthChartPresenter implements Presenter<
  ReviewsPerMonthChartInput,
  CanvasScene
> {
  present(input: ReviewsPerMonthChartInput): CanvasScene {
    const frame = chartFrameOf(input.width);
    const recorder = new CanvasSceneRecorder(frame.width, frame.height);
    const months = input.months;
    if (!months.some((month) => month.count > 0)) {
      recordNoDataMessage(recorder, input.noDataMessage, frame);
      return recorder.scene();
    }
    const scale = countScaleOf(
      frame,
      months.map((month) => month.count),
    );
    recordCountGrid(recorder, frame, scale);

    const points = months.map((month, index) => ({
      x: xOfIndex(frame, index, months.length),
      y: frame.top + frame.plotHeight - month.count * scale.yScale,
      month: month.month,
    }));
    recordAreaLine(recorder, frame, points);
    for (const point of points) recordPoint(recorder, point, CHART_COLORS.reviewPoint);

    recordAxisLabelStyle(recorder);
    for (const point of points) {
      recorder.fillText(point.month.split('-')[1], {
        x: point.x,
        y: frame.height - frame.bottom + 6,
      });
    }
    return recorder.scene();
  }
}
