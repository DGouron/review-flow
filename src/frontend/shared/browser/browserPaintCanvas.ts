import type {
  CanvasBox,
  CanvasPointer,
  CanvasPointerType,
  CanvasWheel,
  ImageLoader,
  InteractiveCanvas,
  PaintContext,
} from '@/frontend/shared/foundation/paintCanvasSeam.js';

/** `InteractiveCanvas` over a real `<canvas>`; the wheel listener is not passive so it can prevent scrolling. */
export class BrowserInteractiveCanvas implements InteractiveCanvas<HTMLImageElement> {
  constructor(private readonly canvas: HTMLCanvasElement) {}

  get width(): number {
    return this.canvas.width;
  }

  set width(value: number) {
    this.canvas.width = value;
  }

  get height(): number {
    return this.canvas.height;
  }

  set height(value: number) {
    this.canvas.height = value;
  }

  getContext(contextId: '2d'): PaintContext<HTMLImageElement> | null {
    return this.canvas.getContext(contextId);
  }

  box(): CanvasBox | null {
    return this.canvas.getBoundingClientRect();
  }

  setCursor(cursor: string): void {
    this.canvas.style.cursor = cursor;
  }

  onPointer(type: CanvasPointerType, listener: (pointer: CanvasPointer) => void): () => void {
    const handler = (event: PointerEvent): void => listener(event);
    this.canvas.addEventListener(type, handler);
    return () => this.canvas.removeEventListener(type, handler);
  }

  onWheel(listener: (wheel: CanvasWheel) => void): () => void {
    const handler = (event: WheelEvent): void => listener(event);
    this.canvas.addEventListener('wheel', handler, { passive: false });
    return () => this.canvas.removeEventListener('wheel', handler);
  }
}

/** Loads `Image` elements; one is drawable once decoded with a non-zero width. */
export class BrowserImageLoader implements ImageLoader<HTMLImageElement> {
  load(source: string): HTMLImageElement {
    const image = new Image();
    image.src = source;
    return image;
  }

  isReady(image: HTMLImageElement): boolean {
    return image.complete && image.naturalWidth > 0;
  }
}
