import type { CanvasDrawingContext, ChartCanvas } from '@/frontend/shared/charts/chartCanvas.js';

export type RecordedCall = readonly [string, ...unknown[]];

class RecordedGradient implements CanvasGradient {
  readonly stops: Array<readonly [number, string]> = [];

  constructor(readonly area: readonly number[]) {}

  addColorStop(offset: number, color: string): void {
    this.stops.push([offset, color]);
  }
}

function describePaint(paint: string | CanvasGradient | CanvasPattern): unknown {
  if (paint instanceof RecordedGradient) return { gradient: paint.area, stops: paint.stops };
  return paint;
}

/** Records every canvas 2D call (style changes included) so a drawing can be compared call by call. */
export class RecordingCanvasContext implements CanvasDrawingContext {
  readonly calls: RecordedCall[] = [];
  private currentFillStyle: string | CanvasGradient | CanvasPattern = '#000000';
  private currentStrokeStyle: string | CanvasGradient | CanvasPattern = '#000000';
  private currentLineWidth = 1;
  private currentLineJoin: CanvasLineJoin = 'miter';
  private currentLineCap: CanvasLineCap = 'butt';
  private currentFont = '10px sans-serif';
  private currentTextAlign: CanvasTextAlign = 'start';
  private currentTextBaseline: CanvasTextBaseline = 'alphabetic';

  get fillStyle(): string | CanvasGradient | CanvasPattern {
    return this.currentFillStyle;
  }
  set fillStyle(value: string | CanvasGradient | CanvasPattern) {
    this.currentFillStyle = value;
    this.calls.push(['fillStyle', describePaint(value)]);
  }
  get strokeStyle(): string | CanvasGradient | CanvasPattern {
    return this.currentStrokeStyle;
  }
  set strokeStyle(value: string | CanvasGradient | CanvasPattern) {
    this.currentStrokeStyle = value;
    this.calls.push(['strokeStyle', describePaint(value)]);
  }
  get lineWidth(): number {
    return this.currentLineWidth;
  }
  set lineWidth(value: number) {
    this.currentLineWidth = value;
    this.calls.push(['lineWidth', value]);
  }
  get lineJoin(): CanvasLineJoin {
    return this.currentLineJoin;
  }
  set lineJoin(value: CanvasLineJoin) {
    this.currentLineJoin = value;
    this.calls.push(['lineJoin', value]);
  }
  get lineCap(): CanvasLineCap {
    return this.currentLineCap;
  }
  set lineCap(value: CanvasLineCap) {
    this.currentLineCap = value;
    this.calls.push(['lineCap', value]);
  }
  get font(): string {
    return this.currentFont;
  }
  set font(value: string) {
    this.currentFont = value;
    this.calls.push(['font', value]);
  }
  get textAlign(): CanvasTextAlign {
    return this.currentTextAlign;
  }
  set textAlign(value: CanvasTextAlign) {
    this.currentTextAlign = value;
    this.calls.push(['textAlign', value]);
  }
  get textBaseline(): CanvasTextBaseline {
    return this.currentTextBaseline;
  }
  set textBaseline(value: CanvasTextBaseline) {
    this.currentTextBaseline = value;
    this.calls.push(['textBaseline', value]);
  }

  setLineDash(segments: number[]): void {
    this.calls.push(['setLineDash', [...segments]]);
  }
  beginPath(): void {
    this.calls.push(['beginPath']);
  }
  closePath(): void {
    this.calls.push(['closePath']);
  }
  moveTo(x: number, y: number): void {
    this.calls.push(['moveTo', x, y]);
  }
  lineTo(x: number, y: number): void {
    this.calls.push(['lineTo', x, y]);
  }
  bezierCurveTo(
    control1X: number,
    control1Y: number,
    control2X: number,
    control2Y: number,
    x: number,
    y: number,
  ): void {
    this.calls.push(['bezierCurveTo', control1X, control1Y, control2X, control2Y, x, y]);
  }
  arc(x: number, y: number, radius: number, startAngle: number, endAngle: number): void {
    this.calls.push(['arc', x, y, radius, startAngle, endAngle]);
  }
  arcTo(x1: number, y1: number, x2: number, y2: number, radius: number): void {
    this.calls.push(['arcTo', x1, y1, x2, y2, radius]);
  }
  fill(): void {
    this.calls.push(['fill']);
  }
  stroke(): void {
    this.calls.push(['stroke']);
  }
  fillText(text: string, x: number, y: number): void {
    this.calls.push(['fillText', text, x, y]);
  }
  scale(x: number, y: number): void {
    this.calls.push(['scale', x, y]);
  }
  save(): void {
    this.calls.push(['save']);
  }
  restore(): void {
    this.calls.push(['restore']);
  }
  clip(): void {
    this.calls.push(['clip']);
  }
  roundRect(x: number, y: number, width: number, height: number, radius: number): void {
    this.calls.push(['roundRect', x, y, width, height, radius]);
  }
  fillRect(x: number, y: number, width: number, height: number): void {
    this.calls.push(['fillRect', x, y, width, height]);
  }
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): CanvasGradient {
    return new RecordedGradient([x0, y0, x1, y1]);
  }

  filledTexts(): string[] {
    return this.calls.flatMap((call) =>
      call[0] === 'fillText' && typeof call[1] === 'string' ? [call[1]] : [],
    );
  }

  count(callName: string): number {
    return this.calls.filter((call) => call[0] === callName).length;
  }
}

/** Like a real canvas, resizing it wipes the drawing: `context.calls` holds the latest paint only. */
export class RecordingChartCanvas implements ChartCanvas {
  height = 150;
  readonly style = { width: '', height: '' };
  readonly context = new RecordingCanvasContext();
  readonly parentElement: { readonly clientWidth: number } | null;
  private currentWidth = 300;
  private resizeCount = 0;
  private readonly contextAvailable: boolean;

  constructor(cardWidth: number | null = 504, contextAvailable = true) {
    this.parentElement = cardWidth === null ? null : { clientWidth: cardWidth };
    this.contextAvailable = contextAvailable;
  }

  get width(): number {
    return this.currentWidth;
  }

  set width(value: number) {
    this.currentWidth = value;
    this.resizeCount += 1;
    this.context.calls.length = 0;
  }

  getContext(): RecordingCanvasContext | null {
    return this.contextAvailable ? this.context : null;
  }

  paintCount(): number {
    return this.resizeCount;
  }
}
