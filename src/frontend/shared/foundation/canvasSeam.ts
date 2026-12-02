/** The stroke-only slice of a 2D canvas context that drawing controllers rely on. */
export interface StrokeContext {
  lineWidth: number;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  clearRect(x: number, y: number, width: number, height: number): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  stroke(): void;
}

/** A canvas element satisfies it structurally; tests pass a recording fake. */
export interface StrokeCanvas {
  readonly width: number;
  readonly height: number;
  getContext(contextId: '2d'): StrokeContext | null;
}
