import type { AnimationFrameHost } from '@/frontend/shared/foundation/animationFrames.js';
import { BrowserAnimationFrames } from '@/frontend/shared/foundation/animationFrames.js';

class StubFrameHost implements AnimationFrameHost {
  readonly requested: Array<(time: number) => void> = [];
  readonly cancelled: number[] = [];
  readonly performance = { now: () => 1234.5 };

  requestAnimationFrame(callback: (time: number) => void): number {
    this.requested.push(callback);
    return this.requested.length;
  }

  cancelAnimationFrame(handle: number): void {
    this.cancelled.push(handle);
  }
}

describe('BrowserAnimationFrames', () => {
  it('delegates frame requests, cancellations and the clock to the host', () => {
    const host = new StubFrameHost();
    const frames = new BrowserAnimationFrames(host);

    const handle = frames.request(() => {});
    frames.cancel(handle);

    expect(handle).toBe(1);
    expect(host.cancelled).toEqual([1]);
    expect(frames.now()).toBe(1234.5);
  });
});
