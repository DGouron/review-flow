import type { CanvasScene } from '@/frontend/shared/charts/canvasScene.js';
import {
  CanvasSceneRecorder,
  linearGradient,
} from '@/frontend/shared/charts/canvasSceneRecorder.js';
import type { ChartFrame } from '@/frontend/shared/charts/chartPrimitives.js';
import {
  CHART_COLORS,
  CHART_FONTS,
  chartFrameOf,
  countScaleOf,
  recordCountGrid,
  recordNoDataMessage,
} from '@/frontend/shared/charts/chartPrimitives.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';

const MAX_WEEKS = 12;
const MILLISECONDS_PER_WEEK = 604800000;

export type ReviewActivityChartInput = {
  readonly timestamps: readonly string[];
  readonly noDataMessage: string;
  readonly width: number;
};

type Bar = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

type LabelledBar = Bar & { readonly count: number; readonly label: string };

function isoWeekOf(date: Date): number {
  const target = new Date(date.valueOf());
  const dayNumber = (date.getDay() + 6) % 7;
  target.setDate(target.getDate() - dayNumber + 3);
  const firstThursday = target.valueOf();
  target.setMonth(0, 1);
  if (target.getDay() !== 4) {
    target.setMonth(0, 1 + ((4 - target.getDay() + 7) % 7));
  }
  return 1 + Math.ceil((firstThursday - target.valueOf()) / MILLISECONDS_PER_WEEK);
}

/** Reviews per `YYYY-Www` key (local calendar year + ISO week), the last 12 keys in key order. */
function weeklyReviewCounts(timestamps: readonly string[]): Array<[string, number]> {
  const weekCounts = new Map<string, number>();
  for (const timestamp of timestamps) {
    const date = new Date(timestamp);
    const key = `${date.getFullYear()}-W${String(isoWeekOf(date)).padStart(2, '0')}`;
    weekCounts.set(key, (weekCounts.get(key) ?? 0) + 1);
  }
  return [...weekCounts.entries()]
    .toSorted(([left], [right]) => left.localeCompare(right))
    .slice(-MAX_WEEKS);
}

function recordRoundedBar(recorder: CanvasSceneRecorder, frame: ChartFrame, bar: Bar): void {
  const baseline = frame.top + frame.plotHeight;
  const cornerRadius = Math.min(4, bar.width / 3);
  recorder.beginPath();
  recorder.moveTo({ x: bar.x, y: baseline });
  recorder.lineTo({ x: bar.x, y: bar.y + cornerRadius });
  recorder.arcTo({ x: bar.x, y: bar.y }, { x: bar.x + cornerRadius, y: bar.y }, cornerRadius);
  recorder.arcTo(
    { x: bar.x + bar.width, y: bar.y },
    { x: bar.x + bar.width, y: bar.y + cornerRadius },
    cornerRadius,
  );
  recorder.lineTo({ x: bar.x + bar.width, y: baseline });
  recorder.closePath();
  recorder.fillStyle(
    linearGradient({ x: bar.x, y: bar.y }, { x: bar.x, y: baseline }, [
      { offset: 0, color: CHART_COLORS.focus },
      { offset: 1, color: CHART_COLORS.barBottom },
    ]),
  );
  recorder.fill();
}

function recordBarLabels(recorder: CanvasSceneRecorder, frame: ChartFrame, bar: LabelledBar): void {
  const centerX = bar.x + bar.width / 2;
  if (bar.count > 0 && bar.height > 16) {
    recorder.fillStyle(CHART_COLORS.textPrimary);
    recorder.font(CHART_FONTS.axis);
    recorder.textAlign('center');
    recorder.textBaseline('bottom');
    recorder.fillText(String(bar.count), { x: centerX, y: bar.y - 3 });
  }
  recorder.fillStyle(CHART_COLORS.textMuted);
  recorder.font(CHART_FONTS.label);
  recorder.textAlign('center');
  recorder.textBaseline('top');
  recorder.fillText(bar.label, { x: centerX, y: frame.height - frame.bottom + 6 });
}

/** Bars of reviews per ISO week over the last 12 weeks that had reviews. */
export class ReviewActivityChartPresenter implements Presenter<
  ReviewActivityChartInput,
  CanvasScene
> {
  present(input: ReviewActivityChartInput): CanvasScene {
    const frame = chartFrameOf(input.width);
    const recorder = new CanvasSceneRecorder(frame.width, frame.height);
    const weeks = weeklyReviewCounts(input.timestamps);
    if (weeks.length === 0) {
      recordNoDataMessage(recorder, input.noDataMessage, frame);
      return recorder.scene();
    }
    const scale = countScaleOf(
      frame,
      weeks.map(([, count]) => count),
    );
    recordCountGrid(recorder, frame, scale);

    const totalBarWidth = frame.plotWidth / weeks.length;
    const barWidth = Math.max(8, totalBarWidth - 6);
    weeks.forEach(([weekKey, count], index) => {
      const height = count * scale.yScale;
      const bar = {
        x: frame.left + index * totalBarWidth + (totalBarWidth - barWidth) / 2,
        y: frame.top + frame.plotHeight - height,
        width: barWidth,
        height,
      };
      recordRoundedBar(recorder, frame, bar);
      recordBarLabels(recorder, frame, { ...bar, count, label: weekKey.split('-')[1] });
    });
    return recorder.scene();
  }
}
