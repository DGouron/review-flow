import { describe, expect, it } from 'vitest';

import { EmberAvatarController } from '@/frontend/modules/pullRequestDetail/interface-adapters/controllers/emberAvatar.controller.js';
import { EmberFlamePresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/emberFlame.presenter.js';
import { FakeAnimationFrames } from '@/tests/stubs/frontend/fakeAnimationFrames.stub.js';
import { FakeGlowCanvas } from '@/tests/stubs/frontend/pullRequestDetail.stub.js';

function avatarOn(canvas: FakeGlowCanvas, colors: Record<string, string> = {}) {
  const animationFrames = new FakeAnimationFrames();
  const controller = new EmberAvatarController({
    presenter: new EmberFlamePresenter(),
    animationFrames,
    readCssVariable: (name) => colors[name] ?? '',
  });
  return { animationFrames, animation: controller.mount(canvas, 'idle') };
}

describe('Ember avatar', () => {
  it('strokes the flame with round caps and a warm glow on every frame', () => {
    const canvas = new FakeGlowCanvas();
    const { animationFrames } = avatarOn(canvas, { '--accent': ' #ffb347 ' });

    animationFrames.runFrame(16);
    animationFrames.runFrame(32);

    expect(canvas.context?.strokes).toHaveLength(2);
    expect(canvas.context?.strokes[0]).toEqual({
      lineWidth: 1.5,
      lineCap: 'round',
      strokeStyle: '#ffb347',
      shadowColor: '#ffb347',
      shadowBlur: 10,
      segments: 140,
    });
    expect(animationFrames.pendingFrameCount()).toBe(1);
  });

  it('follows the chat state and falls back to amber without the colour token', () => {
    const canvas = new FakeGlowCanvas();
    const { animationFrames, animation } = avatarOn(canvas);

    animation.show('error');
    animationFrames.runFrame(16);

    expect(canvas.context?.strokes[0]).toMatchObject({
      lineWidth: 2,
      strokeStyle: '#F4A93D',
      shadowBlur: 12,
    });
  });

  it('cancels its frame on stop so the loop cannot leak', () => {
    const { animationFrames, animation } = avatarOn(new FakeGlowCanvas());

    animation.stop();
    animation.stop();

    expect(animationFrames.pendingFrameCount()).toBe(0);
    expect(animationFrames.cancelled).toEqual([1]);
  });

  it('draws nothing without a 2D context', () => {
    const { animationFrames } = avatarOn(new FakeGlowCanvas(null));

    animationFrames.runFrame(16);

    expect(animationFrames.pendingFrameCount()).toBe(0);
  });
});
