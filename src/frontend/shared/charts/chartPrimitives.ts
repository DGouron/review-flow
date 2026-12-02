import type {
  CanvasPoint,
  CanvasSceneRecorder,
} from '@/frontend/shared/charts/canvasSceneRecorder.js';
import { linearGradient } from '@/frontend/shared/charts/canvasSceneRecorder.js';

export const CHART_COLORS = {
  textPrimary: '#f3f4f6',
  textMuted: '#94a3b8',
  focus: '#f4a93d',
  success: '#34d399',
  reviewPoint: '#fbd38d',
  followupPoint: '#38bdf8',
  gridLine: 'rgba(148, 163, 184, 0.12)',
  targetLine: 'rgba(52, 211, 153, 0.5)',
  areaTop: 'rgba(244, 169, 61, 0.12)',
  areaBottom: 'rgba(244, 169, 61, 0)',
  barBottom: 'rgba(244, 169, 61, 0.3)',
} as const;

export const CHART_FONTS = {
  message: '13px ui-monospace, SFMono-Regular, Menlo, monospace',
  axis: '10px ui-monospace, SFMono-Regular, Menlo, monospace',
  label: '9px ui-monospace, SFMono-Regular, Menlo, monospace',
} as const;

export const CHART_HEIGHT = 180;

export type ChartFrame = {
  readonly width: number;
  readonly height: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
  readonly plotWidth: number;
  readonly plotHeight: number;
};

/** The plot area of a 180 px chart: 20 px above, 20 px right, 30 px below for labels, 35 px left for the axis. */
export function chartFrameOf(width: number): ChartFrame {
  const padding = { top: 20, right: 20, bottom: 30, left: 35 };
  return {
    width,
    height: CHART_HEIGHT,
    ...padding,
    plotWidth: width - padding.left - padding.right,
    plotHeight: CHART_HEIGHT - padding.top - padding.bottom,
  };
}

export function recordNoDataMessage(
  recorder: CanvasSceneRecorder,
  message: string,
  frame: ChartFrame,
): void {
  recorder.fillStyle(CHART_COLORS.textMuted);
  recorder.font(CHART_FONTS.message);
  recorder.textAlign('center');
  recorder.textBaseline('middle');
  recorder.fillText(message, { x: frame.width / 2, y: frame.height / 2 });
}

/** Horizontal x position of the n-th of `count` evenly spread points (centered when alone). */
export function xOfIndex(frame: ChartFrame, index: number, count: number): number {
  return count === 1
    ? frame.left + frame.plotWidth / 2
    : frame.left + (index / (count - 1)) * frame.plotWidth;
}

export function recordHorizontalLine(
  recorder: CanvasSceneRecorder,
  frame: ChartFrame,
  y: number,
): void {
  recorder.moveTo({ x: frame.left, y });
  recorder.lineTo({ x: frame.width - frame.right, y });
}

function controlPointsAt(
  points: readonly CanvasPoint[],
  index: number,
): readonly [CanvasPoint, CanvasPoint] {
  const tension = 0.3;
  const previous = points[Math.max(0, index - 1)];
  const current = points[index];
  const next = points[Math.min(points.length - 1, index + 1)];
  const afterNext = points[Math.min(points.length - 1, index + 2)];
  return [
    {
      x: current.x + (next.x - previous.x) * tension,
      y: current.y + (next.y - previous.y) * tension,
    },
    {
      x: next.x - (afterNext.x - current.x) * tension,
      y: next.y - (afterNext.y - current.y) * tension,
    },
  ];
}

/** Smooth bezier path through the points (a straight segment for two points). */
export function recordSmoothPath(
  recorder: CanvasSceneRecorder,
  points: readonly CanvasPoint[],
): void {
  if (points.length < 2) return;
  recorder.moveTo(points[0]);
  if (points.length === 2) {
    recorder.lineTo(points[1]);
    return;
  }
  for (let index = 0; index < points.length - 1; index++) {
    const [control1, control2] = controlPointsAt(points, index);
    recorder.bezierCurveTo(control1, control2, points[index + 1]);
  }
}

export type CountScale = { readonly maxCount: number; readonly yScale: number };

/** Count scale leaving 15 % headroom above the highest count. */
export function countScaleOf(frame: ChartFrame, counts: readonly number[]): CountScale {
  const maxCount = Math.max(...counts);
  return { maxCount, yScale: maxCount > 0 ? frame.plotHeight / (maxCount * 1.15) : 1 };
}

/** Value grid of a count chart: up to 5 ticks from 0 to the highest count. */
export function recordCountGrid(
  recorder: CanvasSceneRecorder,
  frame: ChartFrame,
  { maxCount, yScale }: CountScale,
): void {
  recorder.font(CHART_FONTS.axis);
  recorder.textAlign('right');
  recorder.fillStyle(CHART_COLORS.textMuted);
  const yTicks = Math.min(maxCount, 5);
  for (let tick = 0; tick <= yTicks; tick++) {
    const value = Math.round((maxCount / yTicks) * tick);
    const y = frame.top + frame.plotHeight - value * yScale;
    recorder.beginPath();
    recorder.strokeStyle(CHART_COLORS.gridLine);
    recorder.lineWidth(0.5);
    recordHorizontalLine(recorder, frame, y);
    recorder.stroke();
    recorder.fillText(String(value), { x: frame.left - 6, y: y + 3 });
  }
}

/** Shaded area under the curve, then the curve itself, when there are at least two points. */
export function recordAreaLine(
  recorder: CanvasSceneRecorder,
  frame: ChartFrame,
  points: readonly CanvasPoint[],
): void {
  if (points.length < 2) return;
  const baseline = frame.height - frame.bottom;
  recorder.beginPath();
  recorder.moveTo({ x: points[0].x, y: baseline });
  recordSmoothPath(recorder, points);
  recorder.lineTo({ x: points[points.length - 1].x, y: baseline });
  recorder.closePath();
  recorder.fillStyle(
    linearGradient({ x: 0, y: frame.top }, { x: 0, y: baseline }, [
      { offset: 0, color: CHART_COLORS.areaTop },
      { offset: 1, color: CHART_COLORS.areaBottom },
    ]),
  );
  recorder.fill();

  recorder.beginPath();
  recordSmoothPath(recorder, points);
  recorder.strokeStyle(CHART_COLORS.focus);
  recorder.lineWidth(2);
  recorder.lineJoin('round');
  recorder.lineCap('round');
  recorder.stroke();
}

export function recordPoint(
  recorder: CanvasSceneRecorder,
  point: CanvasPoint,
  color: string,
): void {
  recorder.beginPath();
  recorder.circle(point, 3.5);
  recorder.fillStyle(color);
  recorder.fill();
  recorder.strokeStyle(CHART_COLORS.textPrimary);
  recorder.lineWidth(1.2);
  recorder.stroke();
}

export function recordAxisLabelStyle(recorder: CanvasSceneRecorder): void {
  recorder.fillStyle(CHART_COLORS.textMuted);
  recorder.font(CHART_FONTS.label);
  recorder.textAlign('center');
  recorder.textBaseline('top');
}
