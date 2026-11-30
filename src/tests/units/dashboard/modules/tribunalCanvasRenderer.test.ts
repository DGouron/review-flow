import { describe, expect, it, vi } from 'vitest';

import { mountTribunalCanvas } from '@/dashboard/modules/tribunalCanvasRenderer.js';
import { TribunalHearingFactory } from '@/tests/factories/tribunalHearing.factory.js';

function createFakeCanvas() {
  const ctx = {
    clearRect: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
    beginPath: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    moveTo: vi.fn(),
    quadraticCurveTo: vi.fn(),
    stroke: vi.fn(),
    fill: vi.fn(),
    clip: vi.fn(),
    drawImage: vi.fn(),
    fillText: vi.fn(),
    strokeStyle: '',
    fillStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    font: '',
    textAlign: 'left',
  };
  return {
    width: 960,
    height: 520,
    getContext: () => ctx,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    ctx,
  };
}

describe('tribunalCanvasRenderer lifecycle', () => {
  it('starts and cleanly cancels rAF loop on destroy', () => {
    const canvas = createFakeCanvas();
    const requestFrame = vi.fn(() => 42);
    const cancelFrame = vi.fn();
    const handle = mountTribunalCanvas({
      canvas,
      snapshot: TribunalHearingFactory.createSnapshot(),
      requestFrame,
      cancelFrame,
      now: () => 0,
      reducedMotion: false,
    });

    expect(requestFrame).toHaveBeenCalledTimes(1);
    handle.resetCamera();
    handle.destroy();
    expect(cancelFrame).toHaveBeenCalledWith(42);
  });

  it('draws a single static frame without starting rAF when reducedMotion is true', () => {
    const canvas = createFakeCanvas();
    const requestFrame = vi.fn(() => 99);
    const handle = mountTribunalCanvas({
      canvas,
      snapshot: TribunalHearingFactory.createSnapshot(),
      requestFrame,
      cancelFrame: vi.fn(),
      now: () => 0,
      reducedMotion: true,
    });

    expect(requestFrame).not.toHaveBeenCalled();
    expect(canvas.ctx.clearRect).toHaveBeenCalled();
    handle.destroy();
  });
});
