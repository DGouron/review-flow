import { WireframeAvatarController } from '@/frontend/modules/setupWizard/interface-adapters/controllers/wireframeAvatar.controller.js';
import { WireframeAvatarPresenter } from '@/frontend/modules/setupWizard/interface-adapters/presenters/wireframeAvatar.presenter.js';
import {
  FakeAnimationFrames,
  FakeStrokeCanvas,
  RecordingStrokeContext,
} from '@/tests/stubs/frontend/fakeAnimationFrames.stub.js';

function avatarOn(canvas: FakeStrokeCanvas, cssVariables: Record<string, string> = {}) {
  const animationFrames = new FakeAnimationFrames();
  const readTokens: string[] = [];
  const controller = new WireframeAvatarController({
    presenter: new WireframeAvatarPresenter(),
    animationFrames,
    readCssVariable: (name) => {
      readTokens.push(name);
      return cssVariables[name] ?? '';
    },
  });
  return { animationFrames, readTokens, animation: controller.mount(canvas, 'idle') };
}

describe('WireframeAvatarController', () => {
  it('strokes the presenter frame on each animation frame, then asks for the next one', () => {
    const canvas = new FakeStrokeCanvas();
    const { animationFrames } = avatarOn(canvas, { '--accent': ' #F4A93D ' });

    animationFrames.runFrame(1000);
    const expected = new WireframeAvatarPresenter().present({
      state: 'idle',
      rotation: 0,
      previousTime: 0,
      time: 1000,
      width: 220,
      height: 220,
    });

    const operations = canvas.context?.operations ?? [];
    expect(operations[0]).toEqual({ kind: 'clearRect', width: 220, height: 220 });
    expect(operations[1]).toEqual({ kind: 'beginPath' });
    expect(operations[2]).toEqual({ kind: 'moveTo', ...expected.segments[0].from });
    expect(operations[3]).toEqual({ kind: 'lineTo', ...expected.segments[0].to });
    expect(operations).toHaveLength(2 + 30 * 2 + 1);
    expect(operations.at(-1)).toEqual({ kind: 'stroke', lineWidth: 1, strokeStyle: '#F4A93D' });
    expect(animationFrames.pendingFrameCount()).toBe(1);
  });

  it('keeps turning from the previous frame and follows the state shown', () => {
    const canvas = new FakeStrokeCanvas();
    const { animationFrames, readTokens, animation } = avatarOn(canvas);

    animationFrames.runFrame(1000);
    animation.show('error');
    animationFrames.runFrame(2000);
    const secondFrame = new WireframeAvatarPresenter().present({
      state: 'error',
      rotation: 0.3,
      previousTime: 1000,
      time: 2000,
      width: 220,
      height: 220,
    });

    expect(readTokens).toEqual(['--accent', '--danger']);
    expect(canvas.context?.strokes().at(-1)).toEqual({
      kind: 'stroke',
      lineWidth: 2,
      strokeStyle: '#F4A93D',
    });
    expect(canvas.context?.operations).toContainEqual({
      kind: 'moveTo',
      ...secondFrame.segments[0].from,
    });
  });

  it('stops the loop for good', () => {
    const { animationFrames, animation } = avatarOn(new FakeStrokeCanvas());

    animation.stop();
    animation.stop();

    expect(animationFrames.cancelled).toEqual([1]);
    expect(animationFrames.pendingFrameCount()).toBe(0);
  });

  it('draws nothing and stops asking for frames without a 2D context', () => {
    const canvas = new FakeStrokeCanvas(null);
    const { animationFrames } = avatarOn(canvas);

    animationFrames.runFrame(16);

    expect(animationFrames.pendingFrameCount()).toBe(0);
  });

  it('starts the clock at mount time', () => {
    const canvas = new FakeStrokeCanvas(new RecordingStrokeContext());
    const animationFrames = new FakeAnimationFrames();
    animationFrames.currentTime = 5000;
    new WireframeAvatarController({
      presenter: new WireframeAvatarPresenter(),
      animationFrames,
      readCssVariable: () => '',
    }).mount(canvas, 'working');

    animationFrames.runFrame(5000);

    const expected = new WireframeAvatarPresenter().present({
      state: 'working',
      rotation: 0,
      previousTime: 5000,
      time: 5000,
      width: 220,
      height: 220,
    });
    expect(canvas.context?.operations[2]).toEqual({ kind: 'moveTo', ...expected.segments[0].from });
  });
});
