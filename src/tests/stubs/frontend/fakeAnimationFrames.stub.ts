import type { AnimationFrames } from '@/frontend/shared/foundation/animationFrames.js';
import type { StrokeCanvas, StrokeContext } from '@/frontend/shared/foundation/canvasSeam.js';

/** Frames only run when the test calls `runFrame(time)`. */
export class FakeAnimationFrames implements AnimationFrames {
  currentTime = 0;
  readonly cancelled: number[] = [];
  private nextHandle = 1;
  private readonly pending = new Map<number, (time: number) => void>();

  now(): number {
    return this.currentTime;
  }

  request(callback: (time: number) => void): number {
    const handle = this.nextHandle;
    this.nextHandle += 1;
    this.pending.set(handle, callback);
    return handle;
  }

  cancel(handle: number): void {
    this.cancelled.push(handle);
    this.pending.delete(handle);
  }

  pendingFrameCount(): number {
    return this.pending.size;
  }

  runFrame(time: number): void {
    this.currentTime = time;
    const callbacks = [...this.pending.values()];
    this.pending.clear();
    for (const callback of callbacks) callback(time);
  }
}

export type StrokeOperation =
  | { readonly kind: 'clearRect'; readonly width: number; readonly height: number }
  | { readonly kind: 'beginPath' }
  | { readonly kind: 'moveTo'; readonly x: number; readonly y: number }
  | { readonly kind: 'lineTo'; readonly x: number; readonly y: number }
  | {
      readonly kind: 'stroke';
      readonly lineWidth: number;
      readonly strokeStyle: string | CanvasGradient | CanvasPattern;
    };

export class RecordingStrokeContext implements StrokeContext {
  lineWidth = 1;
  strokeStyle: string | CanvasGradient | CanvasPattern = '#000000';
  readonly operations: StrokeOperation[] = [];

  clearRect(...area: [x: number, y: number, width: number, height: number]): void {
    const [, , width, height] = area;
    this.operations.push({ kind: 'clearRect', width, height });
  }

  beginPath(): void {
    this.operations.push({ kind: 'beginPath' });
  }

  moveTo(x: number, y: number): void {
    this.operations.push({ kind: 'moveTo', x, y });
  }

  lineTo(x: number, y: number): void {
    this.operations.push({ kind: 'lineTo', x, y });
  }

  stroke(): void {
    this.operations.push({
      kind: 'stroke',
      lineWidth: this.lineWidth,
      strokeStyle: this.strokeStyle,
    });
  }

  strokes(): StrokeOperation[] {
    return this.operations.filter((operation) => operation.kind === 'stroke');
  }
}

export class FakeStrokeCanvas implements StrokeCanvas {
  readonly width = 220;
  readonly height = 220;

  constructor(readonly context: RecordingStrokeContext | null = new RecordingStrokeContext()) {}

  getContext(): StrokeContext | null {
    return this.context;
  }
}
