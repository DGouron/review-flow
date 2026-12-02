import type { AvatarState } from '@/frontend/modules/setupWizard/entities/avatarState.js';
import { WireframeAvatarPresenter } from '@/frontend/modules/setupWizard/interface-adapters/presenters/wireframeAvatar.presenter.js';

type Frame = { state: AvatarState; previousTime: number; time: number; rotation?: number };

function frameOf({ state, previousTime, time, rotation = 0 }: Frame) {
  return new WireframeAvatarPresenter().present({
    state,
    rotation,
    previousTime,
    time,
    width: 220,
    height: 220,
  });
}

describe('WireframeAvatarPresenter', () => {
  it('projects the 30 icosahedron edges exactly like the legacy renderer', () => {
    const frame = frameOf({ state: 'working', previousTime: 1000, time: 1100, rotation: 0.5 });

    expect(frame.rotation).toBe(0.62);
    expect(frame.segments).toHaveLength(30);
    expect(frame.segments[0]).toEqual({
      from: { x: 98.2248413838134, y: 126.51365852793752 },
      to: { x: 99.84130205207029, y: 98.39075380406015 },
    });
    expect(frame.segments[29]).toEqual({
      from: { x: 93.33257185713678, y: 75.21595460644299 },
      to: { x: 99.84130205207029, y: 98.39075380406015 },
    });
  });

  it.each([
    { state: 'idle', token: '--accent', width: 1, speed: 0.3 },
    { state: 'working', token: '--accent', width: 1.5, speed: 1.2 },
    { state: 'success', token: '--success', width: 1.5, speed: 0.6 },
    { state: 'error', token: '--danger', width: 2, speed: 0.2 },
    { state: 'listening', token: '--accent', width: 1.5, speed: 0.45 },
    { state: 'celebrating', token: '--success', width: 2, speed: 1.6 },
  ] as const)('$state strokes $token, $width px wide, turning $speed rad/s', (visual) => {
    const frame = frameOf({ state: visual.state, previousTime: 0, time: 1000 });

    expect(frame.colorToken).toBe(visual.token);
    expect(frame.lineWidth).toBe(visual.width);
    expect(frame.rotation).toBeCloseTo(visual.speed, 10);
  });

  it('never turns backwards when the frame time goes back', () => {
    expect(
      frameOf({ state: 'working', previousTime: 3000, time: 2990, rotation: 5 }).rotation,
    ).toBe(5);
  });

  it('breathes: the projected size follows the pulse over time', () => {
    const calm = frameOf({ state: 'error', previousTime: 0, time: 0 }).segments[0];
    const breathing = frameOf({ state: 'error', previousTime: 0, time: 600 * (Math.PI / 2) })
      .segments[0];

    expect(breathing.from).not.toEqual(calm.from);
  });

  it('strokes the resolved colour token, or the accent fallback when it is unset', () => {
    const presenter = new WireframeAvatarPresenter();

    expect(presenter.strokeColor('  #36C5A0 ')).toBe('#36C5A0');
    expect(presenter.strokeColor('  ')).toBe('#F4A93D');
  });
});
