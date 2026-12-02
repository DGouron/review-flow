import type {
  CanvasBox,
  CanvasPointer,
  CanvasPointerType,
  CanvasWheel,
  ImageLoader,
  InteractiveCanvas,
  PaintContext,
} from '@/frontend/shared/foundation/paintCanvasSeam.js';

export type FakeImage = { readonly source: string };

export type PaintCall = readonly [string, ...unknown[]];

class RecordedPaintGradient implements CanvasGradient {
  readonly stops: Array<readonly [number, string]> = [];

  constructor(
    readonly kind: 'linear' | 'radial',
    readonly area: readonly number[],
  ) {}

  addColorStop(offset: number, color: string): void {
    this.stops.push([offset, color]);
  }
}

function describeStyle(style: string | CanvasGradient | CanvasPattern): unknown {
  if (style instanceof RecordedPaintGradient) {
    return { gradient: style.kind, area: style.area, stops: style.stops };
  }
  return style;
}

/** Records every 2D call and style change in order; text is 7 px per character wide. */
export class RecordingPaintContext implements PaintContext<FakeImage> {
  readonly calls: PaintCall[] = [];
  private styles: {
    fillStyle: string | CanvasGradient | CanvasPattern;
    strokeStyle: string | CanvasGradient | CanvasPattern;
    lineWidth: number;
    globalAlpha: number;
    shadowColor: string;
    shadowBlur: number;
    font: string;
  } = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    globalAlpha: 1,
    shadowColor: 'transparent',
    shadowBlur: 0,
    font: '10px sans-serif',
  };

  get fillStyle(): string | CanvasGradient | CanvasPattern {
    return this.styles.fillStyle;
  }
  set fillStyle(value: string | CanvasGradient | CanvasPattern) {
    this.styles.fillStyle = value;
    this.calls.push(['fillStyle', describeStyle(value)]);
  }
  get strokeStyle(): string | CanvasGradient | CanvasPattern {
    return this.styles.strokeStyle;
  }
  set strokeStyle(value: string | CanvasGradient | CanvasPattern) {
    this.styles.strokeStyle = value;
    this.calls.push(['strokeStyle', describeStyle(value)]);
  }
  get lineWidth(): number {
    return this.styles.lineWidth;
  }
  set lineWidth(value: number) {
    this.styles.lineWidth = value;
    this.calls.push(['lineWidth', value]);
  }
  get globalAlpha(): number {
    return this.styles.globalAlpha;
  }
  set globalAlpha(value: number) {
    this.styles.globalAlpha = value;
    this.calls.push(['globalAlpha', value]);
  }
  get shadowColor(): string {
    return this.styles.shadowColor;
  }
  set shadowColor(value: string) {
    this.styles.shadowColor = value;
    this.calls.push(['shadowColor', value]);
  }
  get shadowBlur(): number {
    return this.styles.shadowBlur;
  }
  set shadowBlur(value: number) {
    this.styles.shadowBlur = value;
    this.calls.push(['shadowBlur', value]);
  }
  get font(): string {
    return this.styles.font;
  }
  set font(value: string) {
    this.styles.font = value;
    this.calls.push(['font', value]);
  }

  save(): void {
    this.calls.push(['save']);
  }
  restore(): void {
    this.calls.push(['restore']);
  }
  setTransform(...matrix: number[]): void {
    this.calls.push(['setTransform', ...matrix]);
  }
  clearRect(...area: number[]): void {
    this.calls.push(['clearRect', ...area]);
  }
  fillRect(...area: number[]): void {
    this.calls.push(['fillRect', ...area]);
  }
  setLineDash(segments: number[]): void {
    this.calls.push(['setLineDash', [...segments]]);
  }
  beginPath(): void {
    this.calls.push(['beginPath']);
  }
  moveTo(x: number, y: number): void {
    this.calls.push(['moveTo', x, y]);
  }
  lineTo(x: number, y: number): void {
    this.calls.push(['lineTo', x, y]);
  }
  arc(...shape: number[]): void {
    this.calls.push(['arc', ...shape]);
  }
  ellipse(...shape: number[]): void {
    this.calls.push(['ellipse', ...shape]);
  }
  roundRect(...shape: number[]): void {
    this.calls.push(['roundRect', ...shape]);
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
  measureText(text: string): { readonly width: number } {
    return { width: text.length * 7 };
  }
  drawImage(image: FakeImage, x: number, y: number, width: number, height: number): void {
    this.calls.push(['drawImage', image.source, x, y, width, height]);
  }
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): CanvasGradient {
    return new RecordedPaintGradient('linear', [x0, y0, x1, y1]);
  }
  createRadialGradient(...area: number[]): CanvasGradient {
    return new RecordedPaintGradient('radial', area);
  }

  callsNamed(name: string): PaintCall[] {
    return this.calls.filter((call) => call[0] === name);
  }

  filledTexts(): unknown[] {
    return this.callsNamed('fillText').map((call) => call[1]);
  }
}

/** An interactive canvas whose gestures the test fires with `pointer` / `wheel`. */
export class FakeInteractiveCanvas implements InteractiveCanvas<FakeImage> {
  width = 960;
  height = 520;
  cursor = '';
  displayedBox: CanvasBox | null = { left: 0, top: 0, width: 960, height: 520 };
  readonly context: RecordingPaintContext | null;
  private readonly pointerListeners = new Map<string, Set<(pointer: CanvasPointer) => void>>();
  private readonly wheelListeners = new Set<(wheel: CanvasWheel) => void>();

  constructor(contextAvailable = true) {
    this.context = contextAvailable ? new RecordingPaintContext() : null;
  }

  getContext(): PaintContext<FakeImage> | null {
    return this.context;
  }

  box(): CanvasBox | null {
    return this.displayedBox;
  }

  setCursor(cursor: string): void {
    this.cursor = cursor;
  }

  onPointer(type: CanvasPointerType, listener: (pointer: CanvasPointer) => void): () => void {
    const listeners = this.pointerListeners.get(type) ?? new Set();
    listeners.add(listener);
    this.pointerListeners.set(type, listeners);
    return () => listeners.delete(listener);
  }

  onWheel(listener: (wheel: CanvasWheel) => void): () => void {
    this.wheelListeners.add(listener);
    return () => this.wheelListeners.delete(listener);
  }

  pointer(type: CanvasPointerType, clientX: number, clientY: number): void {
    for (const listener of this.pointerListeners.get(type) ?? []) listener({ clientX, clientY });
  }

  wheel(deltaY: number): { defaultPrevented: boolean } {
    const outcome = { defaultPrevented: false };
    for (const listener of this.wheelListeners) {
      listener({ deltaY, preventDefault: () => (outcome.defaultPrevented = true) });
    }
    return outcome;
  }

  listenerCount(): number {
    let count = this.wheelListeners.size;
    for (const listeners of this.pointerListeners.values()) count += listeners.size;
    return count;
  }
}

/** Images become drawable when the test says so (`readyAll`), like a decoded `Image`. */
export class FakeImageLoader implements ImageLoader<FakeImage> {
  readonly loaded: string[] = [];
  ready = false;

  load(source: string): FakeImage {
    this.loaded.push(source);
    return { source };
  }

  isReady(): boolean {
    return this.ready;
  }
}
