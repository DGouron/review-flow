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
    lineTo: vi.fn(),
    fillRect: vi.fn(),
    setTransform: vi.fn(),
    setLineDash: vi.fn(),
    roundRect: vi.fn(),
    measureText: vi.fn((text: string) => ({ width: text.length * 7 })),
    createRadialGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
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

  it('sizes its backing store to the displayed box so medallions stay round', () => {
    const canvas = {
      ...createFakeCanvas(),
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 1240, height: 500 }),
    };

    const handle = mountTribunalCanvas({
      canvas,
      snapshot: TribunalHearingFactory.createSnapshot(),
      requestFrame: vi.fn(),
      cancelFrame: vi.fn(),
      now: () => 0,
      reducedMotion: true,
    });

    expect(canvas.width).toBe(1240);
    expect(canvas.height).toBe(500);
    handle.destroy();
  });

  it('labels each agent with a name plate carrying its localized badge', () => {
    const canvas = createFakeCanvas();

    const handle = mountTribunalCanvas({
      canvas,
      snapshot: TribunalHearingFactory.createSnapshot(),
      requestFrame: vi.fn(),
      cancelFrame: vi.fn(),
      now: () => 0,
      reducedMotion: true,
      language: 'fr',
    });

    const labels = canvas.ctx.fillText.mock.calls.map((call: unknown[]) => call[0]);
    expect(labels).toContain('Dave · Greffe');
    expect(labels).toContain('Sentinel · Bugs & Sec');
    handle.destroy();
  });
});
