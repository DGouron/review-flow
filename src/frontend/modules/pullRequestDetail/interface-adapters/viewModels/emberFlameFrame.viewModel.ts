import type { CanvasPoint } from '@/frontend/modules/pullRequestDetail/entities/emberFlame.js';

/** What the avatar controller strokes for one frame of the Ember flame. */
export type EmberFlameFrameViewModel = {
  readonly colorToken: string;
  readonly lineWidth: number;
  readonly glow: number;
  readonly segments: ReadonlyArray<{ readonly from: CanvasPoint; readonly to: CanvasPoint }>;
};
