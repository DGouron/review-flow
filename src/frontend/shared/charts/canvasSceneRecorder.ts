import type {
  CanvasCommand,
  CanvasLineCapStyle,
  CanvasLineJoinStyle,
  CanvasPaint,
  CanvasScene,
  CanvasTextAlignment,
  CanvasTextBaselinePosition,
  GradientStop,
  LinearGradientPaint,
} from '@/frontend/shared/charts/canvasScene.js';

export type CanvasPoint = { readonly x: number; readonly y: number };

export function linearGradient(
  from: CanvasPoint,
  to: CanvasPoint,
  stops: readonly GradientStop[],
): LinearGradientPaint {
  return { kind: 'linearGradient', x0: from.x, y0: from.y, x1: to.x, y1: to.y, stops };
}

/** Mirrors the canvas 2D calls chart code makes, recording them instead of drawing. */
export class CanvasSceneRecorder {
  private readonly recorded: CanvasCommand[] = [];

  constructor(
    private readonly width: number,
    private readonly height: number,
  ) {}

  fillStyle(paint: CanvasPaint): void {
    this.recorded.push({ kind: 'fillStyle', paint });
  }

  strokeStyle(color: string): void {
    this.recorded.push({ kind: 'strokeStyle', color });
  }

  lineWidth(width: number): void {
    this.recorded.push({ kind: 'lineWidth', width });
  }

  setLineDash(segments: readonly number[]): void {
    this.recorded.push({ kind: 'lineDash', segments });
  }

  lineJoin(join: CanvasLineJoinStyle): void {
    this.recorded.push({ kind: 'lineJoin', join });
  }

  lineCap(cap: CanvasLineCapStyle): void {
    this.recorded.push({ kind: 'lineCap', cap });
  }

  font(font: string): void {
    this.recorded.push({ kind: 'font', font });
  }

  textAlign(align: CanvasTextAlignment): void {
    this.recorded.push({ kind: 'textAlign', align });
  }

  textBaseline(baseline: CanvasTextBaselinePosition): void {
    this.recorded.push({ kind: 'textBaseline', baseline });
  }

  beginPath(): void {
    this.recorded.push({ kind: 'beginPath' });
  }

  closePath(): void {
    this.recorded.push({ kind: 'closePath' });
  }

  moveTo(point: CanvasPoint): void {
    this.recorded.push({ kind: 'moveTo', x: point.x, y: point.y });
  }

  lineTo(point: CanvasPoint): void {
    this.recorded.push({ kind: 'lineTo', x: point.x, y: point.y });
  }

  bezierCurveTo(control1: CanvasPoint, control2: CanvasPoint, end: CanvasPoint): void {
    this.recorded.push({
      kind: 'bezierCurveTo',
      control1X: control1.x,
      control1Y: control1.y,
      control2X: control2.x,
      control2Y: control2.y,
      x: end.x,
      y: end.y,
    });
  }

  circle(center: CanvasPoint, radius: number): void {
    this.recorded.push({
      kind: 'arc',
      x: center.x,
      y: center.y,
      radius,
      startAngle: 0,
      endAngle: Math.PI * 2,
    });
  }

  arcTo(corner: CanvasPoint, next: CanvasPoint, radius: number): void {
    this.recorded.push({
      kind: 'arcTo',
      x1: corner.x,
      y1: corner.y,
      x2: next.x,
      y2: next.y,
      radius,
    });
  }

  fill(): void {
    this.recorded.push({ kind: 'fill' });
  }

  stroke(): void {
    this.recorded.push({ kind: 'stroke' });
  }

  save(): void {
    this.recorded.push({ kind: 'save' });
  }

  restore(): void {
    this.recorded.push({ kind: 'restore' });
  }

  clip(): void {
    this.recorded.push({ kind: 'clip' });
  }

  roundRect(corner: CanvasPoint, width: number, height: number, radius: number): void {
    this.recorded.push({ kind: 'roundRect', x: corner.x, y: corner.y, width, height, radius });
  }

  fillRect(corner: CanvasPoint, width: number, height: number): void {
    this.recorded.push({ kind: 'fillRect', x: corner.x, y: corner.y, width, height });
  }

  fillText(text: string, position: CanvasPoint): void {
    this.recorded.push({ kind: 'fillText', text, x: position.x, y: position.y });
  }

  scene(): CanvasScene {
    return { width: this.width, height: this.height, commands: [...this.recorded] };
  }
}
