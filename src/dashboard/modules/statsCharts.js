import { DEFAULT_TARGET_GRADE } from './constants.js';
import { t } from './i18n.js';
import { gradeRank, outcomeOfReviewEvent, QUALITY_GRADES } from './quality.js';

const COLORS = {
  textPrimary: '#f3f4f6',
  textMuted: '#94a3b8',
  focus: '#f4a93d',
  success: '#34d399',
  warning: '#fbbf24',
  danger: '#f87171',
  reviewPoint: '#fbd38d',
  followupPoint: '#38bdf8',
  gridLine: 'rgba(148, 163, 184, 0.12)',
  targetLine: 'rgba(52, 211, 153, 0.5)',
  areaFill: 'rgba(244, 169, 61, 0.08)',
};

/**
 * @param {CanvasRenderingContext2D} context
 * @param {number} cssWidth
 * @param {number} cssHeight
 * @returns {number}
 */
function setupHiDpiCanvas(context, cssWidth, cssHeight) {
  const dpr = window.devicePixelRatio || 1;
  const canvas = context.canvas;
  canvas.width = cssWidth * dpr;
  canvas.height = cssHeight * dpr;
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;
  context.scale(dpr, dpr);
  return dpr;
}

/**
 * @param {string} canvasId
 * @returns {{ canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D, cssWidth: number } | null}
 */
function getCanvasContext(canvasId) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const cssWidth = canvas.parentElement?.clientWidth ? canvas.parentElement.clientWidth - 24 : 460;
  return { canvas, ctx, cssWidth };
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} message
 * @param {number} cssWidth
 * @param {number} cssHeight
 */
function drawNoDataMessage(ctx, message, cssWidth, cssHeight) {
  ctx.fillStyle = COLORS.textMuted;
  ctx.font = '13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(message, cssWidth / 2, cssHeight / 2);
}

/**
 * Compute bezier control points for smooth curves between data points
 * @param {Array<{x: number, y: number}>} points
 * @param {number} index
 * @param {number} tension
 * @returns {{cp1x: number, cp1y: number, cp2x: number, cp2y: number}}
 */
function bezierControlPoints(points, index, tension = 0.3) {
  const previous = points[Math.max(0, index - 1)];
  const current = points[index];
  const next = points[Math.min(points.length - 1, index + 1)];
  const afterNext = points[Math.min(points.length - 1, index + 2)];

  const cp1x = current.x + (next.x - previous.x) * tension;
  const cp1y = current.y + (next.y - previous.y) * tension;
  const cp2x = next.x - (afterNext.x - current.x) * tension;
  const cp2y = next.y - (afterNext.y - current.y) * tension;

  return { cp1x, cp1y, cp2x, cp2y };
}

/**
 * Draw a smooth bezier path through points
 * @param {CanvasRenderingContext2D} ctx
 * @param {Array<{x: number, y: number}>} points
 */
function drawSmoothPath(ctx, points) {
  if (points.length < 2) return;

  ctx.moveTo(points[0].x, points[0].y);

  if (points.length === 2) {
    ctx.lineTo(points[1].x, points[1].y);
    return;
  }

  for (let index = 0; index < points.length - 1; index++) {
    const { cp1x, cp1y, cp2x, cp2y } = bezierControlPoints(points, index);
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, points[index + 1].x, points[index + 1].y);
  }
}

const MAX_INDIVIDUAL_TREND_POINTS = 40;

/**
 * @param {{ timestamp: string }} entry
 * @returns {string}
 */
function dayMonthLabelOf(entry) {
  const date = new Date(entry.timestamp);
  return `${date.getDate()}/${date.getMonth() + 1}`;
}

/**
 * @param {number} timestampMs
 * @returns {number}
 */
function utcWeekStartOf(timestampMs) {
  const date = new Date(timestampMs);
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - daysSinceMonday);
}

/**
 * Chronological grade ranks to plot (A highest). A long history is averaged
 * per UTC week, otherwise every judged review is its own point.
 * @param {Array<Record<string, unknown>>} reviews
 * @returns {Array<{ rank: number, timestamp: string, type: 'review' | 'followup' | 'week' }>}
 */
export function gradeTrendSeries(reviews) {
  const judged = reviews
    .map((review) => ({ review, grade: outcomeOfReviewEvent(review).grade }))
    .filter((entry) => entry.grade !== null)
    .toSorted(
      (left, right) =>
        Date.parse(String(left.review.timestamp)) - Date.parse(String(right.review.timestamp)),
    );

  if (judged.length <= MAX_INDIVIDUAL_TREND_POINTS) {
    return judged.map(({ review, grade }) => ({
      rank: gradeRank(grade),
      timestamp: String(review.timestamp),
      type: review.type === 'followup' ? 'followup' : 'review',
    }));
  }

  const weeks = new Map();
  for (const { review, grade } of judged) {
    const weekStart = utcWeekStartOf(Date.parse(String(review.timestamp)));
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
 * Draw a line chart of review grades over time, A on top.
 * @param {string} canvasId
 * @param {Array<Record<string, unknown>>} reviews
 * @param {'A' | 'B' | 'C' | 'D' | 'E'} [targetGrade]
 */
export function drawGradeTrendChart(canvasId, reviews, targetGrade = DEFAULT_TARGET_GRADE) {
  const setup = getCanvasContext(canvasId);
  if (!setup) return;
  const { ctx, cssWidth } = setup;
  const cssHeight = 180;
  setupHiDpiCanvas(ctx, cssWidth, cssHeight);

  const series = gradeTrendSeries(reviews);

  const padding = { top: 20, right: 20, bottom: 30, left: 35 };
  const chartWidth = cssWidth - padding.left - padding.right;
  const chartHeight = cssHeight - padding.top - padding.bottom;
  const maxRank = QUALITY_GRADES.length - 1;
  const yOfRank = (rank) => padding.top + chartHeight - (rank / maxRank) * chartHeight;
  const xOfIndex = (index) =>
    series.length === 1
      ? padding.left + chartWidth / 2
      : padding.left + (index / (series.length - 1)) * chartWidth;

  if (series.length === 0) {
    drawNoDataMessage(ctx, t('stats.noChartData'), cssWidth, cssHeight);
    return;
  }

  ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  for (const grade of QUALITY_GRADES) {
    const y = yOfRank(gradeRank(grade));
    ctx.beginPath();
    ctx.strokeStyle = COLORS.gridLine;
    ctx.lineWidth = 0.5;
    ctx.moveTo(padding.left, y);
    ctx.lineTo(cssWidth - padding.right, y);
    ctx.stroke();
    ctx.fillStyle = COLORS.textMuted;
    ctx.fillText(grade, padding.left - 6, y + 3);
  }

  const targetY = yOfRank(gradeRank(targetGrade));
  ctx.beginPath();
  ctx.setLineDash([5, 4]);
  ctx.strokeStyle = COLORS.targetLine;
  ctx.lineWidth = 1;
  ctx.moveTo(padding.left, targetY);
  ctx.lineTo(cssWidth - padding.right, targetY);
  ctx.stroke();
  ctx.setLineDash([]);

  const points = series.map((entry, index) => ({
    x: xOfIndex(index),
    y: yOfRank(entry.rank),
    entry,
  }));

  if (points.length >= 2) {
    const gradient = ctx.createLinearGradient(0, padding.top, 0, cssHeight - padding.bottom);
    gradient.addColorStop(0, 'rgba(244, 169, 61, 0.12)');
    gradient.addColorStop(1, 'rgba(244, 169, 61, 0)');

    ctx.beginPath();
    ctx.moveTo(points[0].x, cssHeight - padding.bottom);
    drawSmoothPath(ctx, points);
    ctx.lineTo(points[points.length - 1].x, cssHeight - padding.bottom);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    ctx.beginPath();
    drawSmoothPath(ctx, points);
    ctx.strokeStyle = COLORS.focus;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  const windowSize = 5;
  if (series.length >= windowSize) {
    const movingAvgPoints = [];
    for (let index = windowSize - 1; index < series.length; index++) {
      let sum = 0;
      for (let offset = 0; offset < windowSize; offset++) {
        sum += series[index - offset].rank;
      }
      movingAvgPoints.push({ x: xOfIndex(index), y: yOfRank(sum / windowSize) });
    }

    ctx.beginPath();
    drawSmoothPath(ctx, movingAvgPoints);
    ctx.strokeStyle = COLORS.success;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const point of points) {
    ctx.beginPath();
    ctx.arc(point.x, point.y, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = point.entry.type === 'followup' ? COLORS.followupPoint : COLORS.reviewPoint;
    ctx.fill();
    ctx.strokeStyle = COLORS.textPrimary;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  ctx.fillStyle = COLORS.textMuted;
  ctx.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const labelStep = Math.max(1, Math.ceil(points.length / 6));
  for (let labelIndex = 0; labelIndex < points.length; labelIndex += labelStep) {
    const isTooCloseToLast = points.length - 1 - labelIndex < labelStep / 2 && labelIndex !== 0;
    if (isTooCloseToLast) continue;
    ctx.fillText(
      dayMonthLabelOf(points[labelIndex].entry),
      points[labelIndex].x,
      cssHeight - padding.bottom + 6,
    );
  }
  if (points.length > 1) {
    const lastPoint = points[points.length - 1];
    ctx.fillText(dayMonthLabelOf(lastPoint.entry), lastPoint.x, cssHeight - padding.bottom + 6);
  }
}

/**
 * Draw a line chart showing the number of reviews per month across the
 * trailing twelve months. The points are already computed and zero-filled
 * by the presenter, so this renders them as-is.
 * @param {string} canvasId
 * @param {Array<{ month: string, count: number }>} monthlyVolume
 */
export function drawReviewsPerMonthChart(canvasId, monthlyVolume) {
  const setup = getCanvasContext(canvasId);
  if (!setup) return;
  const { ctx, cssWidth } = setup;
  const cssHeight = 180;
  setupHiDpiCanvas(ctx, cssWidth, cssHeight);

  const series = monthlyVolume || [];
  const hasReviews = series.some((point) => point.count > 0);

  if (!hasReviews) {
    drawNoDataMessage(ctx, t('stats.noChartData'), cssWidth, cssHeight);
    return;
  }

  const padding = { top: 20, right: 20, bottom: 30, left: 35 };
  const chartWidth = cssWidth - padding.left - padding.right;
  const chartHeight = cssHeight - padding.top - padding.bottom;

  const maxCount = Math.max(...series.map((point) => point.count));
  const yScale = maxCount > 0 ? chartHeight / (maxCount * 1.15) : 1;

  ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.textMuted;
  const yTicks = Math.min(maxCount, 5);
  for (let tick = 0; tick <= yTicks; tick++) {
    const value = Math.round((maxCount / yTicks) * tick);
    const y = padding.top + chartHeight - value * yScale;
    ctx.beginPath();
    ctx.strokeStyle = COLORS.gridLine;
    ctx.lineWidth = 0.5;
    ctx.moveTo(padding.left, y);
    ctx.lineTo(cssWidth - padding.right, y);
    ctx.stroke();
    ctx.fillText(String(value), padding.left - 6, y + 3);
  }

  const points = series.map((point, index) => {
    const x =
      series.length === 1
        ? padding.left + chartWidth / 2
        : padding.left + (index / (series.length - 1)) * chartWidth;
    const y = padding.top + chartHeight - point.count * yScale;
    return { x, y, point };
  });

  if (points.length >= 2) {
    const gradient = ctx.createLinearGradient(0, padding.top, 0, cssHeight - padding.bottom);
    gradient.addColorStop(0, 'rgba(244, 169, 61, 0.12)');
    gradient.addColorStop(1, 'rgba(244, 169, 61, 0)');

    ctx.beginPath();
    ctx.moveTo(points[0].x, cssHeight - padding.bottom);
    drawSmoothPath(ctx, points);
    ctx.lineTo(points[points.length - 1].x, cssHeight - padding.bottom);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    ctx.beginPath();
    drawSmoothPath(ctx, points);
    ctx.strokeStyle = COLORS.focus;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  for (const entry of points) {
    ctx.beginPath();
    ctx.arc(entry.x, entry.y, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.reviewPoint;
    ctx.fill();
    ctx.strokeStyle = COLORS.textPrimary;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }

  ctx.fillStyle = COLORS.textMuted;
  ctx.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (const entry of points) {
    const label = entry.point.month.split('-')[1];
    ctx.fillText(label, entry.x, cssHeight - padding.bottom + 6);
  }
}

/**
 * Get ISO week number from a date
 * @param {Date} date
 * @returns {number}
 */
function getIsoWeek(date) {
  const target = new Date(date.valueOf());
  const dayNumber = (date.getDay() + 6) % 7;
  target.setDate(target.getDate() - dayNumber + 3);
  const firstThursday = target.valueOf();
  target.setMonth(0, 1);
  if (target.getDay() !== 4) {
    target.setMonth(0, 1 + ((4 - target.getDay() + 7) % 7));
  }
  return 1 + Math.ceil((firstThursday - target.valueOf()) / 604800000);
}

/**
 * Draw a bar chart showing number of reviews per week
 * @param {string} canvasId
 * @param {Array<{timestamp: string}>} reviews
 */
export function drawReviewActivityChart(canvasId, reviews) {
  const setup = getCanvasContext(canvasId);
  if (!setup) return;
  const { ctx, cssWidth } = setup;
  const cssHeight = 180;
  setupHiDpiCanvas(ctx, cssWidth, cssHeight);

  if (!reviews || reviews.length === 0) {
    drawNoDataMessage(ctx, t('stats.noChartData'), cssWidth, cssHeight);
    return;
  }

  const weekCounts = new Map();
  for (const review of reviews) {
    const date = new Date(review.timestamp);
    const year = date.getFullYear();
    const week = getIsoWeek(date);
    const key = `${year}-W${String(week).padStart(2, '0')}`;
    weekCounts.set(key, (weekCounts.get(key) || 0) + 1);
  }

  const sortedWeeks = Array.from(weekCounts.entries())
    .toSorted(([a], [b]) => a.localeCompare(b))
    .slice(-12);

  if (sortedWeeks.length === 0) {
    drawNoDataMessage(ctx, t('stats.noChartData'), cssWidth, cssHeight);
    return;
  }

  const padding = { top: 20, right: 20, bottom: 30, left: 35 };
  const chartWidth = cssWidth - padding.left - padding.right;
  const chartHeight = cssHeight - padding.top - padding.bottom;

  const maxCount = Math.max(...sortedWeeks.map(([, count]) => count));
  const yScale = maxCount > 0 ? chartHeight / (maxCount * 1.15) : 1;

  ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.textMuted;
  const yTicks = Math.min(maxCount, 5);
  for (let tick = 0; tick <= yTicks; tick++) {
    const value = Math.round((maxCount / yTicks) * tick);
    const y = padding.top + chartHeight - value * yScale;
    ctx.beginPath();
    ctx.strokeStyle = COLORS.gridLine;
    ctx.lineWidth = 0.5;
    ctx.moveTo(padding.left, y);
    ctx.lineTo(cssWidth - padding.right, y);
    ctx.stroke();
    ctx.fillText(String(value), padding.left - 6, y + 3);
  }

  const barGap = 6;
  const totalBarWidth = chartWidth / sortedWeeks.length;
  const barWidth = Math.max(8, totalBarWidth - barGap);
  const cornerRadius = Math.min(4, barWidth / 3);

  for (let index = 0; index < sortedWeeks.length; index++) {
    const [weekLabel, count] = sortedWeeks[index];
    const barHeight = count * yScale;
    const x = padding.left + index * totalBarWidth + (totalBarWidth - barWidth) / 2;
    const y = padding.top + chartHeight - barHeight;

    const gradient = ctx.createLinearGradient(x, y, x, padding.top + chartHeight);
    gradient.addColorStop(0, COLORS.focus);
    gradient.addColorStop(1, 'rgba(244, 169, 61, 0.3)');

    ctx.beginPath();
    ctx.moveTo(x, padding.top + chartHeight);
    ctx.lineTo(x, y + cornerRadius);
    ctx.arcTo(x, y, x + cornerRadius, y, cornerRadius);
    ctx.arcTo(x + barWidth, y, x + barWidth, y + cornerRadius, cornerRadius);
    ctx.lineTo(x + barWidth, padding.top + chartHeight);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    if (count > 0 && barHeight > 16) {
      ctx.fillStyle = COLORS.textPrimary;
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(String(count), x + barWidth / 2, y - 3);
    }

    const shortLabel = weekLabel.split('-')[1];
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(shortLabel, x + barWidth / 2, cssHeight - padding.bottom + 6);
  }
}

/**
 * Draw a horizontal bar chart showing how many judged reviews got each grade.
 * @param {string} canvasId
 * @param {Array<Record<string, unknown>>} reviews
 */
export function drawGradeDistributionChart(canvasId, reviews) {
  const setup = getCanvasContext(canvasId);
  if (!setup) return;
  const { ctx, cssWidth } = setup;
  const cssHeight = 120;
  setupHiDpiCanvas(ctx, cssWidth, cssHeight);

  const grades = reviews
    .map((review) => outcomeOfReviewEvent(review).grade)
    .filter((grade) => grade !== null);

  if (grades.length === 0) {
    drawNoDataMessage(ctx, t('stats.noChartData'), cssWidth, cssHeight);
    return;
  }

  const gradeColors = [
    COLORS.success,
    COLORS.success,
    COLORS.warning,
    COLORS.danger,
    COLORS.danger,
  ];
  const ranges = QUALITY_GRADES.map((grade, index) => ({
    label: grade,
    color: gradeColors[index],
    count: grades.filter((reviewGrade) => reviewGrade === grade).length,
  }));

  const padding = { top: 8, right: 50, bottom: 8, left: 50 };
  const chartWidth = cssWidth - padding.left - padding.right;
  const chartHeight = cssHeight - padding.top - padding.bottom;

  const maxCount = Math.max(...ranges.map((range) => range.count));
  const barGap = 4;
  const barHeight = Math.min(16, (chartHeight - barGap * (ranges.length - 1)) / ranges.length);
  const totalHeight = ranges.length * barHeight + (ranges.length - 1) * barGap;
  const startY = padding.top + (chartHeight - totalHeight) / 2;
  const cornerRadius = 3;

  for (let index = 0; index < ranges.length; index++) {
    const range = ranges[index];
    const y = startY + index * (barHeight + barGap);
    const barWidth = maxCount > 0 ? (range.count / maxCount) * chartWidth : 0;
    const actualBarWidth = Math.max(barWidth, range.count > 0 ? 6 : 0);

    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(range.label, padding.left - 8, y + barHeight / 2);

    if (actualBarWidth > 0) {
      ctx.beginPath();
      ctx.roundRect(padding.left, y, actualBarWidth, barHeight, cornerRadius);
      ctx.fillStyle = range.color;
      ctx.fill();
    }

    ctx.fillStyle = COLORS.textPrimary;
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(range.count), padding.left + actualBarWidth + 6, y + barHeight / 2);
  }
}

/**
 * Draw a vertical bar chart showing the project-wide bug count per category.
 * The view model bars are already sorted from highest to lowest count.
 * @param {string} canvasId
 * @param {{ isEmpty: boolean, emptyMessage: string, bars: Array<{ categoryKey: string, label: string, count: number }> }} bugsByCategory
 */
export function drawBugsByCategoryChart(canvasId, bugsByCategory) {
  const setup = getCanvasContext(canvasId);
  if (!setup) return;
  const { ctx, cssWidth } = setup;
  const cssHeight = 180;
  setupHiDpiCanvas(ctx, cssWidth, cssHeight);

  if (!bugsByCategory || bugsByCategory.isEmpty) {
    const message = bugsByCategory?.emptyMessage || t('stats.noCategoryData');
    drawNoDataMessage(ctx, message, cssWidth, cssHeight);
    return;
  }

  const bars = bugsByCategory.bars;
  const padding = { top: 20, right: 20, bottom: 44, left: 35 };
  const chartWidth = cssWidth - padding.left - padding.right;
  const chartHeight = cssHeight - padding.top - padding.bottom;

  const maxCount = Math.max(...bars.map((bar) => bar.count));
  const yScale = maxCount > 0 ? chartHeight / (maxCount * 1.15) : 1;

  ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.textMuted;
  const yTicks = Math.min(maxCount, 5);
  for (let tick = 0; tick <= yTicks; tick++) {
    const value = Math.round((maxCount / yTicks) * tick);
    const y = padding.top + chartHeight - value * yScale;
    ctx.beginPath();
    ctx.strokeStyle = COLORS.gridLine;
    ctx.lineWidth = 0.5;
    ctx.moveTo(padding.left, y);
    ctx.lineTo(cssWidth - padding.right, y);
    ctx.stroke();
    ctx.fillText(String(value), padding.left - 6, y + 3);
  }

  const barGap = 8;
  const totalBarWidth = chartWidth / bars.length;
  const barWidth = Math.max(8, totalBarWidth - barGap);
  const cornerRadius = Math.min(4, barWidth / 3);

  for (let index = 0; index < bars.length; index++) {
    const bar = bars[index];
    const barHeight = bar.count * yScale;
    const x = padding.left + index * totalBarWidth + (totalBarWidth - barWidth) / 2;
    const y = padding.top + chartHeight - barHeight;

    const gradient = ctx.createLinearGradient(x, y, x, padding.top + chartHeight);
    gradient.addColorStop(0, COLORS.focus);
    gradient.addColorStop(1, 'rgba(244, 169, 61, 0.3)');

    ctx.beginPath();
    ctx.moveTo(x, padding.top + chartHeight);
    ctx.lineTo(x, y + cornerRadius);
    ctx.arcTo(x, y, x + cornerRadius, y, cornerRadius);
    ctx.arcTo(x + barWidth, y, x + barWidth, y + cornerRadius, cornerRadius);
    ctx.lineTo(x + barWidth, padding.top + chartHeight);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    if (bar.count > 0 && barHeight > 16) {
      ctx.fillStyle = COLORS.textPrimary;
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(String(bar.count), x + barWidth / 2, y - 3);
    }

    ctx.fillStyle = COLORS.textMuted;
    ctx.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(
      t('stats.category.' + bar.categoryKey),
      x + barWidth / 2,
      cssHeight - padding.bottom + 6,
    );
  }
}

/**
 * Animate a counter from 0 to targetValue
 * @param {HTMLElement} element
 * @param {number} targetValue
 * @param {number} duration
 * @param {string} [suffix]
 */
export function animateCounter(element, targetValue, duration, suffix) {
  const displaySuffix = suffix || '';

  function renderFinal() {
    const isDecimal = !Number.isInteger(targetValue);
    if (isDecimal) {
      element.textContent = targetValue.toFixed(1) + displaySuffix;
    } else {
      element.textContent = String(targetValue) + displaySuffix;
    }
  }

  const reducedMotion =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : true;

  if (reducedMotion || targetValue < 0) {
    renderFinal();
    return;
  }

  const startTime = performance.now();
  const isDecimal = !Number.isInteger(targetValue);

  function easeOutExpo(progress) {
    return progress === 1 ? 1 : 1 - 2 ** (-10 * progress);
  }

  function update(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const easedProgress = easeOutExpo(progress);
    const currentValue = targetValue * easedProgress;

    if (progress < 1) {
      if (isDecimal) {
        element.textContent = currentValue.toFixed(1);
      } else {
        element.textContent = String(Math.round(currentValue));
      }
      requestAnimationFrame(update);
    } else {
      renderFinal();
    }
  }

  requestAnimationFrame(update);
}
