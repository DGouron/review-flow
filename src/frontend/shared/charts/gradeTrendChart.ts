import type { CanvasScene } from '@/frontend/shared/charts/canvasScene.js';
import type { CanvasPoint } from '@/frontend/shared/charts/canvasSceneRecorder.js';
import { CanvasSceneRecorder } from '@/frontend/shared/charts/canvasSceneRecorder.js';
import type { ChartFrame } from '@/frontend/shared/charts/chartPrimitives.js';
import {
  CHART_COLORS,
  CHART_FONTS,
  chartFrameOf,
  recordAreaLine,
  recordAxisLabelStyle,
  recordHorizontalLine,
  recordNoDataMessage,
  recordPoint,
  recordSmoothPath,
  xOfIndex,
} from '@/frontend/shared/charts/chartPrimitives.js';
import type { GradedReviewEvent, QualityGrade } from '@/frontend/shared/quality/qualityGrade.js';
import {
  gradeOfReviewEvent,
  gradeRank,
  QUALITY_GRADES,
} from '@/frontend/shared/quality/qualityGrade.js';

export type TrendReviewEvent = GradedReviewEvent & {
  readonly timestamp: string;
  readonly followup: boolean;
};

export type GradeTrendPoint = {
  readonly rank: number;
  readonly timestamp: string;
  readonly type: 'review' | 'followup' | 'week';
};

export type GradeTrendChart = {
  readonly series: readonly GradeTrendPoint[];
  readonly targetGrade: QualityGrade;
  readonly noDataMessage: string;
};

const MAX_INDIVIDUAL_TREND_POINTS = 40;
const MOVING_AVERAGE_WINDOW = 5;
const MAX_RANK = QUALITY_GRADES.length - 1;

function utcWeekStartOf(timestampMilliseconds: number): number {
  const date = new Date(timestampMilliseconds);
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - daysSinceMonday);
}

function weeklyAverages(
  judged: ReadonlyArray<{ readonly event: TrendReviewEvent; readonly grade: QualityGrade }>,
): GradeTrendPoint[] {
  const weeks = new Map<number, { total: number; count: number }>();
  for (const { event, grade } of judged) {
    const weekStart = utcWeekStartOf(Date.parse(event.timestamp));
    const bucket = weeks.get(weekStart) ?? { total: 0, count: 0 };
    bucket.total += gradeRank(grade);
    bucket.count += 1;
    weeks.set(weekStart, bucket);
  }
  return [...weeks.entries()].map(([weekStart, bucket]) => ({
    rank: bucket.total / bucket.count,
    timestamp: new Date(weekStart).toISOString(),
    type: 'week',
  }));
}

/**
 * Chronological grade ranks to plot (A highest). A long history is averaged per UTC week,
 * otherwise every judged review is its own point.
 */
export function gradeTrendSeries(events: readonly TrendReviewEvent[]): GradeTrendPoint[] {
  const judged = events
    .flatMap((event) => {
      const grade = gradeOfReviewEvent(event);
      return grade === null ? [] : [{ event, grade }];
    })
    .toSorted(
      (left, right) => Date.parse(left.event.timestamp) - Date.parse(right.event.timestamp),
    );

  if (judged.length > MAX_INDIVIDUAL_TREND_POINTS) return weeklyAverages(judged);
  return judged.map(({ event, grade }) => ({
    rank: gradeRank(grade),
    timestamp: event.timestamp,
    type: event.followup ? 'followup' : 'review',
  }));
}

function yOfRank(frame: ChartFrame, rank: number): number {
  return frame.top + frame.plotHeight - (rank / MAX_RANK) * frame.plotHeight;
}

function dayMonthLabelOf(point: GradeTrendPoint): string {
  const date = new Date(point.timestamp);
  return `${date.getDate()}/${date.getMonth() + 1}`;
}

function recordGradeGrid(
  recorder: CanvasSceneRecorder,
  frame: ChartFrame,
  target: QualityGrade,
): void {
  recorder.font(CHART_FONTS.axis);
  recorder.textAlign('right');
  for (const grade of QUALITY_GRADES) {
    const y = yOfRank(frame, gradeRank(grade));
    recorder.beginPath();
    recorder.strokeStyle(CHART_COLORS.gridLine);
    recorder.lineWidth(0.5);
    recordHorizontalLine(recorder, frame, y);
    recorder.stroke();
    recorder.fillStyle(CHART_COLORS.textMuted);
    recorder.fillText(grade, { x: frame.left - 6, y: y + 3 });
  }
  recorder.beginPath();
  recorder.setLineDash([5, 4]);
  recorder.strokeStyle(CHART_COLORS.targetLine);
  recorder.lineWidth(1);
  recordHorizontalLine(recorder, frame, yOfRank(frame, gradeRank(target)));
  recorder.stroke();
  recorder.setLineDash([]);
}

function recordMovingAverage(
  recorder: CanvasSceneRecorder,
  frame: ChartFrame,
  series: readonly GradeTrendPoint[],
): void {
  if (series.length < MOVING_AVERAGE_WINDOW) return;
  const averagePoints: CanvasPoint[] = [];
  for (let index = MOVING_AVERAGE_WINDOW - 1; index < series.length; index++) {
    let sum = 0;
    for (let offset = 0; offset < MOVING_AVERAGE_WINDOW; offset++)
      sum += series[index - offset].rank;
    averagePoints.push({
      x: xOfIndex(frame, index, series.length),
      y: yOfRank(frame, sum / MOVING_AVERAGE_WINDOW),
    });
  }
  recorder.beginPath();
  recordSmoothPath(recorder, averagePoints);
  recorder.strokeStyle(CHART_COLORS.success);
  recorder.lineWidth(1.5);
  recorder.setLineDash([3, 3]);
  recorder.lineJoin('round');
  recorder.lineCap('round');
  recorder.stroke();
  recorder.setLineDash([]);
}

function recordDateLabels(
  recorder: CanvasSceneRecorder,
  frame: ChartFrame,
  points: ReadonlyArray<CanvasPoint & { readonly entry: GradeTrendPoint }>,
): void {
  recordAxisLabelStyle(recorder);
  const labelY = frame.height - frame.bottom + 6;
  const labelStep = Math.max(1, Math.ceil(points.length / 6));
  for (let labelIndex = 0; labelIndex < points.length; labelIndex += labelStep) {
    const isTooCloseToLast = points.length - 1 - labelIndex < labelStep / 2 && labelIndex !== 0;
    if (isTooCloseToLast) continue;
    recorder.fillText(dayMonthLabelOf(points[labelIndex].entry), {
      x: points[labelIndex].x,
      y: labelY,
    });
  }
  if (points.length > 1) {
    const lastPoint = points[points.length - 1];
    recorder.fillText(dayMonthLabelOf(lastPoint.entry), { x: lastPoint.x, y: labelY });
  }
}

/** Grade over time, A on top, with the target grade dashed and a 5-review moving average. */
export function gradeTrendScene(chart: GradeTrendChart, width: number): CanvasScene {
  const frame = chartFrameOf(width);
  const recorder = new CanvasSceneRecorder(frame.width, frame.height);
  if (chart.series.length === 0) {
    recordNoDataMessage(recorder, chart.noDataMessage, frame);
    return recorder.scene();
  }
  recordGradeGrid(recorder, frame, chart.targetGrade);
  const points = chart.series.map((entry, index) => ({
    x: xOfIndex(frame, index, chart.series.length),
    y: yOfRank(frame, entry.rank),
    entry,
  }));
  recordAreaLine(recorder, frame, points);
  recordMovingAverage(recorder, frame, chart.series);
  for (const point of points) {
    const color =
      point.entry.type === 'followup' ? CHART_COLORS.followupPoint : CHART_COLORS.reviewPoint;
    recordPoint(recorder, point, color);
  }
  recordDateLabels(recorder, frame, points);
  return recorder.scene();
}
