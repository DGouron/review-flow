import type { TrackedMergeRequestSheet } from '@/frontend/modules/pullRequestDetail/entities/mergeRequestSheet.js';
import { resolvedThreadsOf } from '@/frontend/modules/pullRequestDetail/entities/mergeRequestSheet.js';
import type { SheetReviewEvent } from '@/frontend/modules/pullRequestDetail/entities/trackedMergeRequest.js';
import { formatSheetTime } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/mergeRequestSheet.presenter.js';
import type { CanvasScene } from '@/frontend/shared/charts/canvasScene.js';
import type { CanvasPoint } from '@/frontend/shared/charts/canvasSceneRecorder.js';
import {
  CanvasSceneRecorder,
  linearGradient,
} from '@/frontend/shared/charts/canvasSceneRecorder.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import type { QualityGrade } from '@/frontend/shared/quality/qualityGrade.js';
import { gradeRank, QUALITY_GRADES } from '@/frontend/shared/quality/qualityGrade.js';

/** Legacy `mrSheet.js` palette. */
const COLORS = {
  textPrimary: '#e8efff',
  textMuted: '#8393b0',
  focus: '#7ad8ff',
  success: '#62d3a8',
  warning: '#f4bc71',
  danger: '#f07f88',
  reviewPoint: '#f59e0b',
  followupPoint: '#3b82f6',
  gridLine: 'rgba(131, 147, 176, 0.15)',
  targetLine: 'rgba(98, 211, 168, 0.5)',
  areaFill: 'rgba(122, 216, 255, 0.08)',
};

const TIMELINE_HEIGHT = 180;
const BREAKDOWN_HEIGHT = 120;
const PADDING = { top: 20, right: 20, bottom: 35, left: 35 };

type GradedReview = SheetReviewEvent & { readonly grade: QualityGrade };

type TimelinePoint = CanvasPoint & { readonly review: GradedReview };

export type GradeTimelineRequest = {
  readonly reviews: readonly SheetReviewEvent[];
  readonly targetGrade: QualityGrade;
  readonly nowMilliseconds: number;
};

function gradedReviewsOf(reviews: readonly SheetReviewEvent[]): GradedReview[] {
  return reviews
    .flatMap((review) =>
      review.outcome.grade === null ? [] : [{ ...review, grade: review.outcome.grade }],
    )
    .toSorted(
      (left, right) =>
        new Date(left.timestamp ?? '').getTime() - new Date(right.timestamp ?? '').getTime(),
    );
}

function pointColorOf(review: SheetReviewEvent): string {
  return review.type === 'followup' ? COLORS.followupPoint : COLORS.reviewPoint;
}

function centeredMessage(width: number, height: number, message: string): CanvasScene {
  const recorder = new CanvasSceneRecorder(width, height);
  recorder.fillStyle(COLORS.textMuted);
  recorder.font('13px system-ui, sans-serif');
  recorder.textAlign('center');
  recorder.fillText(message, { x: width / 2, y: height / 2 });
  return recorder.scene();
}

/** Legacy `drawGradeTimeline` and `drawIssuesBreakdown`, recorded as canvas scenes. */
export class MergeRequestChartsPresenter {
  constructor(private readonly translator: Translator) {}

  gradeTimeline(request: GradeTimelineRequest, width: number): CanvasScene {
    const height = TIMELINE_HEIGHT;
    const scored = gradedReviewsOf(request.reviews);
    if (scored.length === 0) return centeredMessage(width, height, 'No data');
    const chartWidth = width - PADDING.left - PADDING.right;
    const chartHeight = height - PADDING.top - PADDING.bottom;
    const maxRank = QUALITY_GRADES.length - 1;
    const yOf = (grade: QualityGrade): number =>
      PADDING.top + chartHeight - (gradeRank(grade) / maxRank) * chartHeight;
    const dateOf = (review: GradedReview): string =>
      formatSheetTime(this.translator, review.timestamp, request.nowMilliseconds);
    const recorder = new CanvasSceneRecorder(width, height);
    recorder.fillStyle(COLORS.gridLine);
    recorder.font('10px system-ui, sans-serif');
    recorder.textAlign('right');
    for (const grade of QUALITY_GRADES) {
      const y = yOf(grade);
      recorder.beginPath();
      recorder.strokeStyle(COLORS.gridLine);
      recorder.lineWidth(0.5);
      recorder.moveTo({ x: PADDING.left, y });
      recorder.lineTo({ x: width - PADDING.right, y });
      recorder.stroke();
      recorder.fillStyle(COLORS.textMuted);
      recorder.fillText(grade, { x: PADDING.left - 6, y: y + 3 });
    }
    const targetY = yOf(request.targetGrade);
    recorder.beginPath();
    recorder.setLineDash([5, 4]);
    recorder.strokeStyle(COLORS.targetLine);
    recorder.lineWidth(1);
    recorder.moveTo({ x: PADDING.left, y: targetY });
    recorder.lineTo({ x: width - PADDING.right, y: targetY });
    recorder.stroke();
    recorder.setLineDash([]);
    if (scored.length === 1) {
      const review = scored[0];
      const center = { x: PADDING.left + chartWidth / 2, y: yOf(review.grade) };
      this.recordPoint(recorder, center, 5, pointColorOf(review));
      recorder.fillStyle(COLORS.textMuted);
      recorder.font('9px system-ui, sans-serif');
      recorder.textAlign('center');
      recorder.fillText(dateOf(review), { x: center.x, y: height - 8 });
      return recorder.scene();
    }
    const points: TimelinePoint[] = scored.map((review, index) => ({
      x: PADDING.left + (index / (scored.length - 1)) * chartWidth,
      y: yOf(review.grade),
      review,
    }));
    this.recordArea(recorder, points, height);
    for (const point of points) this.recordPoint(recorder, point, 4, pointColorOf(point.review));
    recorder.fillStyle(COLORS.textMuted);
    recorder.font('9px system-ui, sans-serif');
    recorder.textAlign('center');
    const labelStep = Math.max(1, Math.floor(points.length / Math.min(points.length, 5)));
    for (let labelIndex = 0; labelIndex < points.length; labelIndex += labelStep) {
      const point = points[labelIndex];
      recorder.fillText(dateOf(point.review), { x: point.x, y: height - 8 });
    }
    if ((points.length - 1) % labelStep !== 0) {
      const lastPoint = points[points.length - 1];
      recorder.fillText(dateOf(lastPoint.review), { x: lastPoint.x, y: height - 8 });
    }
    return recorder.scene();
  }

  issuesBreakdown(sheet: TrackedMergeRequestSheet, width: number): CanvasScene {
    const height = BREAKDOWN_HEIGHT;
    const allSegments = [
      { value: sheet.totalBlocking, color: COLORS.danger, label: 'Blocking' },
      { value: sheet.totalWarnings, color: COLORS.warning, label: 'Warnings' },
      { value: resolvedThreadsOf(sheet), color: COLORS.success, label: 'Resolved' },
    ];
    const total = allSegments.reduce((sum, segment) => sum + segment.value, 0);
    if (total === 0) return centeredMessage(width, height, 'No issues');
    const bar = { x: 20, y: 30, height: 28, radius: 8 };
    const barWidth = width - bar.x * 2;
    const recorder = new CanvasSceneRecorder(width, height);
    recorder.save();
    recorder.beginPath();
    recorder.roundRect({ x: bar.x, y: bar.y }, barWidth, bar.height, bar.radius);
    recorder.clip();
    let currentX = bar.x;
    for (const segment of allSegments.filter((candidate) => candidate.value > 0)) {
      const segmentWidth = (segment.value / total) * barWidth;
      recorder.fillStyle(segment.color);
      recorder.fillRect({ x: currentX, y: bar.y }, segmentWidth, bar.height);
      currentX += segmentWidth;
    }
    recorder.restore();
    const labelY = bar.y + bar.height + 28;
    recorder.font('11px system-ui, sans-serif');
    const segmentSpacing = width / allSegments.length;
    allSegments.forEach((segment, segmentIndex) => {
      const labelX = segmentSpacing * segmentIndex + segmentSpacing / 2;
      recorder.beginPath();
      recorder.circle({ x: labelX - 25, y: labelY - 4 }, 4);
      recorder.fillStyle(segment.color);
      recorder.fill();
      recorder.fillStyle(COLORS.textMuted);
      recorder.textAlign('left');
      recorder.fillText(`${segment.label}: ${segment.value}`, { x: labelX - 18, y: labelY });
    });
    return recorder.scene();
  }

  private recordPoint(
    recorder: CanvasSceneRecorder,
    center: CanvasPoint,
    radius: number,
    color: string,
  ): void {
    recorder.beginPath();
    recorder.circle(center, radius);
    recorder.fillStyle(color);
    recorder.fill();
    recorder.strokeStyle(COLORS.textPrimary);
    recorder.lineWidth(1.5);
    recorder.stroke();
  }

  private recordArea(
    recorder: CanvasSceneRecorder,
    points: readonly TimelinePoint[],
    height: number,
  ): void {
    const baseline = height - PADDING.bottom;
    const first = points[0];
    const last = points[points.length - 1];
    recorder.beginPath();
    recorder.moveTo({ x: first.x, y: baseline });
    for (const point of points) recorder.lineTo(point);
    recorder.lineTo({ x: last.x, y: baseline });
    recorder.closePath();
    recorder.fillStyle(
      linearGradient({ x: 0, y: PADDING.top }, { x: 0, y: baseline }, [
        { offset: 0, color: COLORS.areaFill },
        { offset: 1, color: 'transparent' },
      ]),
    );
    recorder.fill();
    recorder.beginPath();
    recorder.moveTo(first);
    for (const point of points.slice(1)) recorder.lineTo(point);
    recorder.strokeStyle(COLORS.focus);
    recorder.lineWidth(2);
    recorder.lineJoin('round');
    recorder.stroke();
  }
}
