import { describe, expect, it } from 'vitest';

import {
  avatarStateOf,
  foldAnswer,
  isSendableQuestion,
} from '@/frontend/modules/pullRequestDetail/entities/emberConversation.js';
import {
  buildFlameWireframe,
  emberRadiusFactor,
  emberSwayOffset,
  emberVisualOf,
  FLAME_BASE_Y,
  FLAME_TIP_Y,
  projectFlameVertex,
} from '@/frontend/modules/pullRequestDetail/entities/emberFlame.js';

const projection = { tilt: 0.12, distance: 4, scale: 66, centerX: 60, centerY: 60 };

describe('ember flame', () => {
  it('makes the working state lean, flicker and glow harder than idle', () => {
    const idle = emberVisualOf('idle');
    const working = emberVisualOf('working');

    expect(working.swayAmount).toBeGreaterThan(idle.swayAmount);
    expect(working.flicker).toBeGreaterThan(idle.flicker);
    expect(working.glow).toBeGreaterThan(idle.glow);
  });

  it('paints the error state with its own colour token', () => {
    expect(emberVisualOf('error').colorToken).toBe('--danger');
    expect(emberVisualOf('idle').colorToken).toBe('--accent');
  });

  it('has one tip vertex plus a rings × meridians body, joined by spokes, meridians and rings', () => {
    const flame = buildFlameWireframe(7, 10);

    expect(flame.vertices).toHaveLength(71);
    expect(flame.vertices[0]).toEqual([0, FLAME_TIP_Y, 0]);
    expect(flame.edges).toHaveLength(10 + 6 * 10 + 7 * 10);
  });

  it('leans the tip far more than the base for a positive sway', () => {
    const tip = [0, FLAME_TIP_Y, 0] as const;
    const base = [0, FLAME_BASE_Y, 0] as const;

    const tipShift =
      projectFlameVertex(tip, 0, 0.2, projection).x - projectFlameVertex(tip, 0, 0, projection).x;
    const baseShift =
      projectFlameVertex(base, 0, 0.2, projection).x - projectFlameVertex(base, 0, 0, projection).x;

    expect(tipShift).toBeGreaterThan(0);
    expect(baseShift).toBeCloseTo(0);
  });

  it('breathes from 1 at time 0 within its flicker envelope, and sways from 0 within its amplitude', () => {
    const visual = emberVisualOf('working');

    expect(emberRadiusFactor(visual, 0)).toBe(1);
    expect(emberSwayOffset(visual, 0)).toBe(0);
    for (let time = 0; time < 5000; time += 37) {
      expect(Math.abs(emberRadiusFactor(visual, time) - 1)).toBeLessThanOrEqual(visual.flicker);
      expect(Math.abs(emberSwayOffset(visual, time))).toBeLessThanOrEqual(visual.swayAmount);
    }
  });
});

describe('ember conversation', () => {
  it('appends chunks and leaves the answer unchanged for any other event', () => {
    expect(foldAnswer('Hel', { kind: 'chunk', text: 'lo' })).toBe('Hello');
    expect(foldAnswer('Hello', { kind: 'other' })).toBe('Hello');
  });

  it('drives the avatar from status and error events only', () => {
    expect(avatarStateOf({ kind: 'status', state: 'working' })).toBe('working');
    expect(avatarStateOf({ kind: 'status', state: 'idle' })).toBe('idle');
    expect(avatarStateOf({ kind: 'status', state: 'thinking' })).toBeNull();
    expect(avatarStateOf({ kind: 'error', message: null })).toBe('error');
    expect(avatarStateOf({ kind: 'chunk', text: 'a' })).toBeNull();
  });

  it('never sends a blank question', () => {
    expect(isSendableQuestion('  \n ')).toBe(false);
    expect(isSendableQuestion('Why?')).toBe(true);
  });
});
