import { describe, expect, it } from 'vitest';

import type { TribunalRole } from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import type { CourtroomCanvasMount } from '@/frontend/modules/tribunal/interface-adapters/controllers/courtroomCanvas.controller.js';
import { CourtroomCanvasController } from '@/frontend/modules/tribunal/interface-adapters/controllers/courtroomCanvas.controller.js';
import { CourtroomAvatarPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/courtroomAvatar.presenter.js';
import { CourtroomFramePresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/courtroomFrame.presenter.js';
import { TribunalPortraitPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/tribunalPortrait.presenter.js';
import { tribunalTranslations } from '@/frontend/modules/tribunal/tribunal.translations.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { TribunalHearingBuilder } from '@/tests/builders/frontend/tribunalHearing.builder.js';
import { FakeAnimationFrames } from '@/tests/stubs/frontend/fakeAnimationFrames.stub.js';
import type { FakeImage } from '@/tests/stubs/frontend/recordingPaintCanvas.stub.js';
import {
  FakeImageLoader,
  FakeInteractiveCanvas,
} from '@/tests/stubs/frontend/recordingPaintCanvas.stub.js';

// Greffe's medallion centre in a 960×520 viewport with the default camera (legacy golden value).
const GREFFE = { x: 480.64778858100607, y: 250.40782878920118 };

function drawing(options: { reducedMotion?: boolean; pixelRatio?: number } = {}) {
  const animationFrames = new FakeAnimationFrames();
  const images = new FakeImageLoader();
  const canvas = new FakeInteractiveCanvas();
  const selected: TribunalRole[] = [];
  const controller = new CourtroomCanvasController<FakeImage>({
    presenter: new CourtroomFramePresenter(
      new DictionaryTranslator('fr', [tribunalTranslations]),
      new CourtroomAvatarPresenter(),
      new TribunalPortraitPresenter(),
    ),
    animationFrames,
    images,
    pixelRatio: () => options.pixelRatio ?? 1,
  });
  const mount: CourtroomCanvasMount<FakeImage> = {
    canvas,
    scene: {
      roles: new TribunalHearingBuilder().build().roles,
      activeArcs: [],
      selectedRole: 'greffe',
      activeSpeakerRole: null,
      autoOrbit: false,
    },
    reducedMotion: options.reducedMotion ?? false,
    onSelectRole: (role) => selected.push(role),
  };
  const animation = controller.mount(mount);
  return { animation, animationFrames, images, canvas, selected };
}

function paintedFrames(canvas: FakeInteractiveCanvas): number {
  return canvas.context?.callsNamed('clearRect').length ?? 0;
}

describe('courtroom canvas drawing', () => {
  it('paints one frame per animation frame and keeps the loop running', () => {
    const { animationFrames, canvas } = drawing();

    animationFrames.runFrame(16);
    animationFrames.runFrame(32);

    expect(paintedFrames(canvas)).toBe(2);
    expect(animationFrames.pendingFrameCount()).toBe(1);
    expect(canvas.context?.filledTexts()).toContain('Dave · Greffe');
  });

  it('cancels the loop and releases the gestures when stopped', () => {
    const { animation, animationFrames, canvas } = drawing();

    animation.stop();

    expect(animationFrames.cancelled).toHaveLength(1);
    expect(animationFrames.pendingFrameCount()).toBe(0);
    expect(canvas.listenerCount()).toBe(0);
  });

  it('draws a single static frame under reduced motion', () => {
    const { animationFrames, canvas } = drawing({ reducedMotion: true });

    expect(paintedFrames(canvas)).toBe(1);
    expect(animationFrames.pendingFrameCount()).toBe(0);
  });

  it('sizes the backing store to the displayed box and the pixel ratio, at most 2', () => {
    const { animationFrames, canvas } = drawing({ pixelRatio: 3 });
    canvas.displayedBox = { left: 0, top: 0, width: 1240.4, height: 500 };

    animationFrames.runFrame(16);

    expect([canvas.width, canvas.height]).toEqual([2480, 1000]);
    expect(canvas.context?.callsNamed('setTransform')[0]).toEqual([
      'setTransform',
      2,
      0,
      0,
      2,
      0,
      0,
    ]);
  });

  it('keeps the canvas size when the box is unknown', () => {
    const { animationFrames, canvas } = drawing();
    canvas.displayedBox = null;

    animationFrames.runFrame(16);

    expect([canvas.width, canvas.height]).toEqual([960, 520]);
  });

  it('loads each portrait once and draws them once decoded', () => {
    const { animationFrames, images, canvas } = drawing();

    animationFrames.runFrame(16);
    images.ready = true;
    animationFrames.runFrame(32);

    expect(images.loaded).toHaveLength(7);
    expect(images.loaded[0]).toMatch(/^data:image\/svg\+xml;charset=utf-8,%3Csvg/);
    expect(canvas.context?.callsNamed('drawImage')).toHaveLength(7);
  });

  it('selects the avatar clicked without dragging', () => {
    const { animationFrames, canvas, selected } = drawing();
    animationFrames.runFrame(16);

    canvas.pointer('pointerdown', GREFFE.x, GREFFE.y);
    canvas.pointer('pointerup', GREFFE.x, GREFFE.y);
    canvas.pointer('pointerup', GREFFE.x, GREFFE.y);

    expect(selected).toEqual(['greffe']);
  });

  it('orbits on a drag instead of selecting', () => {
    const { animationFrames, canvas, selected } = drawing({ reducedMotion: true });
    const before = canvas.context?.callsNamed('moveTo')[0];

    canvas.pointer('pointerdown', 100, 100);
    canvas.pointer('pointermove', 160, 120);
    canvas.pointer('pointerup', 160, 120);

    expect(selected).toEqual([]);
    expect(paintedFrames(canvas)).toBe(2);
    expect(canvas.context?.callsNamed('moveTo').at(-200)).not.toEqual(before);
    expect(animationFrames.pendingFrameCount()).toBe(0);
  });

  it('points at a hovered avatar and grabs elsewhere', () => {
    const { animationFrames, canvas } = drawing();
    animationFrames.runFrame(16);

    canvas.pointer('pointermove', GREFFE.x, GREFFE.y);
    expect(canvas.cursor).toBe('pointer');
    canvas.pointer('pointermove', 0, 0);
    expect(canvas.cursor).toBe('grab');
  });

  it('zooms on the wheel without scrolling the page, redrawing a static scene', () => {
    const { canvas } = drawing({ reducedMotion: true });

    const wheel = canvas.wheel(-100);

    expect(wheel.defaultPrevented).toBe(true);
    expect(paintedFrames(canvas)).toBe(2);
  });

  it('redraws a static scene when the camera is reset', () => {
    const { animation, canvas } = drawing({ reducedMotion: true });

    animation.resetCamera();

    expect(paintedFrames(canvas)).toBe(2);
  });

  it('draws nothing without a 2D context', () => {
    const animationFrames = new FakeAnimationFrames();
    const canvas = new FakeInteractiveCanvas(false);
    new CourtroomCanvasController<FakeImage>({
      presenter: new CourtroomFramePresenter(
        new DictionaryTranslator('fr', [tribunalTranslations]),
        new CourtroomAvatarPresenter(),
        new TribunalPortraitPresenter(),
      ),
      animationFrames,
      images: new FakeImageLoader(),
      pixelRatio: () => 1,
    }).mount({
      canvas,
      scene: {
        roles: [],
        activeArcs: [],
        selectedRole: 'greffe',
        activeSpeakerRole: null,
        autoOrbit: true,
      },
      reducedMotion: false,
      onSelectRole: () => {},
    });

    animationFrames.runFrame(16);

    expect(animationFrames.pendingFrameCount()).toBe(0);
  });
});
