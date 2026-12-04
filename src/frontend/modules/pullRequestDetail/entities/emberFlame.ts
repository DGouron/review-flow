import type { EmberAvatarState } from '@/frontend/modules/pullRequestDetail/entities/emberConversation.js';

/** Top of the flame (the tip) in model space. */
export const FLAME_TIP_Y = 1.5;
/** Bottom of the flame (the rounded base) in model space. */
export const FLAME_BASE_Y = -1.15;

/** Stroke and animation parameters of one avatar state (legacy `EmberVisual`). */
export type EmberVisual = {
  /** CSS custom property of the warm stroke. */
  readonly colorToken: string;
  readonly lineWidth: number;
  /** Radians per second of the slow Y rotation. */
  readonly rotationSpeed: number;
  /** Radians per millisecond of the candle-lean sway. */
  readonly swaySpeed: number;
  /** Horizontal lean amplitude at the flame tip. */
  readonly swayAmount: number;
  /** Amplitude of the scale shimmer. */
  readonly flicker: number;
  /** Stroke shadow blur in pixels. */
  readonly glow: number;
};

const EMBER_VISUALS: Readonly<Record<EmberAvatarState, EmberVisual>> = {
  idle: {
    colorToken: '--accent',
    lineWidth: 1.5,
    rotationSpeed: 0.3,
    swaySpeed: 0.0011,
    swayAmount: 0.08,
    flicker: 0.025,
    glow: 10,
  },
  working: {
    colorToken: '--accent',
    lineWidth: 1.8,
    rotationSpeed: 0.6,
    swaySpeed: 0.0026,
    swayAmount: 0.22,
    flicker: 0.16,
    glow: 16,
  },
  error: {
    colorToken: '--danger',
    lineWidth: 2,
    rotationSpeed: 0.18,
    swaySpeed: 0.0018,
    swayAmount: 0.14,
    flicker: 0.22,
    glow: 12,
  },
};

export function emberVisualOf(state: EmberAvatarState): EmberVisual {
  return EMBER_VISUALS[state];
}

export type Vertex = readonly [number, number, number];

export type FlameWireframe = {
  readonly vertices: readonly Vertex[];
  readonly edges: ReadonlyArray<readonly [number, number]>;
};

/** Teardrop profile: pointed at the top (ringT 0), bulging in the lower third, a small rounded base. */
function flameRadius(ringT: number): number {
  return Math.sin(Math.PI * ringT ** 1.3) * 0.9 + 0.06;
}

/** Surface of revolution: one tip vertex plus `rings` × `meridians`, joined by spokes, meridians and rings. */
export function buildFlameWireframe(rings: number, meridians: number): FlameWireframe {
  const vertices: Vertex[] = [[0, FLAME_TIP_Y, 0]];
  const indexAt = (ring: number, meridian: number): number => 1 + ring * meridians + meridian;
  for (let ring = 0; ring < rings; ring += 1) {
    const ringT = (ring + 1) / rings;
    const y = FLAME_TIP_Y + (FLAME_BASE_Y - FLAME_TIP_Y) * ringT;
    const radius = flameRadius(ringT);
    for (let meridian = 0; meridian < meridians; meridian += 1) {
      const angle = (meridian / meridians) * Math.PI * 2;
      vertices.push([Math.cos(angle) * radius, y, Math.sin(angle) * radius]);
    }
  }
  const edges: Array<readonly [number, number]> = [];
  for (let meridian = 0; meridian < meridians; meridian += 1) edges.push([0, indexAt(0, meridian)]);
  for (let ring = 0; ring < rings - 1; ring += 1) {
    for (let meridian = 0; meridian < meridians; meridian += 1) {
      edges.push([indexAt(ring, meridian), indexAt(ring + 1, meridian)]);
    }
  }
  for (let ring = 0; ring < rings; ring += 1) {
    for (let meridian = 0; meridian < meridians; meridian += 1) {
      edges.push([indexAt(ring, meridian), indexAt(ring, (meridian + 1) % meridians)]);
    }
  }
  return { vertices, edges };
}

export type FlameProjection = {
  readonly tilt: number;
  readonly distance: number;
  readonly scale: number;
  readonly centerX: number;
  readonly centerY: number;
};

export type CanvasPoint = { readonly x: number; readonly y: number };

/** Rotates around Y, leans the upper body by `swayOffset` scaled by height, tilts, then a perspective divide. */
export function projectFlameVertex(
  vertex: Vertex,
  rotationRadians: number,
  swayOffset: number,
  projection: FlameProjection,
): CanvasPoint {
  const [x, y, z] = vertex;
  const cosY = Math.cos(rotationRadians);
  const sinY = Math.sin(rotationRadians);
  const rotatedX = x * cosY + z * sinY;
  const rotatedZ = -x * sinY + z * cosY;
  const heightFactor = (y - FLAME_BASE_Y) / (FLAME_TIP_Y - FLAME_BASE_Y);
  const leanedX = rotatedX + swayOffset * heightFactor;
  const cosTilt = Math.cos(projection.tilt);
  const sinTilt = Math.sin(projection.tilt);
  const tiltedY = y * cosTilt - rotatedZ * sinTilt;
  const tiltedZ = y * sinTilt + rotatedZ * cosTilt;
  const perspective = projection.scale / (tiltedZ + projection.distance);
  return {
    x: projection.centerX + leanedX * perspective,
    y: projection.centerY - tiltedY * perspective,
  };
}

const SHIMMER_SLOW_FREQUENCY = 0.013;
const SHIMMER_FAST_FREQUENCY = 0.031;
const SHIMMER_SLOW_WEIGHT = 0.6;
const SHIMMER_FAST_WEIGHT = 0.4;

/** Breathing multiplier of the flame scale: 1 at time 0, always within 1 ± flicker. */
export function emberRadiusFactor(visual: EmberVisual, time: number): number {
  const shimmer =
    visual.flicker *
    (SHIMMER_SLOW_WEIGHT * Math.sin(time * SHIMMER_SLOW_FREQUENCY) +
      SHIMMER_FAST_WEIGHT * Math.sin(time * SHIMMER_FAST_FREQUENCY));
  return 1 + shimmer;
}

/** Horizontal lean of the tip: 0 at time 0, always within ± swayAmount. */
export function emberSwayOffset(visual: EmberVisual, time: number): number {
  return visual.swayAmount * Math.sin(time * visual.swaySpeed);
}
