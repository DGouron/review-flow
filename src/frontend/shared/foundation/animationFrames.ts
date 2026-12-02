/** Port over `requestAnimationFrame`; `now()` shares the frame timestamps' timeline. */
export interface AnimationFrames {
  now(): number;
  request(callback: (time: number) => void): number;
  cancel(handle: number): void;
}

/** The part of `window` this adapter relies on. */
export type AnimationFrameHost = {
  requestAnimationFrame(callback: (time: number) => void): number;
  cancelAnimationFrame(handle: number): void;
  readonly performance: { now(): number };
};

export class BrowserAnimationFrames implements AnimationFrames {
  constructor(private readonly host: AnimationFrameHost) {}

  now(): number {
    return this.host.performance.now();
  }

  request(callback: (time: number) => void): number {
    return this.host.requestAnimationFrame(callback);
  }

  cancel(handle: number): void {
    this.host.cancelAnimationFrame(handle);
  }
}
