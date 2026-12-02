/**
 * The 2D context slice an animated scene paints with, beyond the stroke-only `canvasSeam.ts`.
 * A real `CanvasRenderingContext2D` satisfies it with `Image = CanvasImageSource`; tests pass a recording fake.
 */
export interface PaintContext<Image> {
  fillStyle: string | CanvasGradient | CanvasPattern;
  strokeStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  globalAlpha: number;
  shadowColor: string;
  shadowBlur: number;
  font: string;
  save(): void;
  restore(): void;
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void;
  clearRect(x: number, y: number, width: number, height: number): void;
  fillRect(x: number, y: number, width: number, height: number): void;
  setLineDash(segments: number[]): void;
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arc(x: number, y: number, radius: number, startAngle: number, endAngle: number): void;
  ellipse(
    x: number,
    y: number,
    radiusX: number,
    radiusY: number,
    rotation: number,
    startAngle: number,
    endAngle: number,
  ): void;
  roundRect(x: number, y: number, width: number, height: number, radius: number): void;
  fill(): void;
  stroke(): void;
  fillText(text: string, x: number, y: number): void;
  measureText(text: string): { readonly width: number };
  drawImage(image: Image, x: number, y: number, width: number, height: number): void;
  createLinearGradient(x0: number, y0: number, x1: number, y1: number): CanvasGradient;
  createRadialGradient(
    x0: number,
    y0: number,
    radius0: number,
    x1: number,
    y1: number,
    radius1: number,
  ): CanvasGradient;
}

export type CanvasBox = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
};

export type CanvasPointer = { readonly clientX: number; readonly clientY: number };

export type CanvasWheel = { readonly deltaY: number; preventDefault(): void };

export type CanvasPointerType = 'pointerdown' | 'pointermove' | 'pointerup';

/** A canvas the user can drag, hover and scroll; each listener registration returns its removal. */
export interface InteractiveCanvas<Image> {
  width: number;
  height: number;
  getContext(contextId: '2d'): PaintContext<Image> | null;
  /** The displayed box (`getBoundingClientRect`), or null when unknown. */
  box(): CanvasBox | null;
  setCursor(cursor: string): void;
  onPointer(type: CanvasPointerType, listener: (pointer: CanvasPointer) => void): () => void;
  onWheel(listener: (wheel: CanvasWheel) => void): () => void;
}

/** Loads images by URL (data URIs included) and tells when one can be drawn. */
export interface ImageLoader<Image> {
  load(source: string): Image;
  isReady(image: Image): boolean;
}
