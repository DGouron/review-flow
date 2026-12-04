import type { AvatarState } from '@/frontend/modules/setupWizard/entities/avatarState.js';
import type { WireframeFrameViewModel } from '@/frontend/modules/setupWizard/interface-adapters/viewModels/wireframeFrame.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';

/** One animation frame: the avatar state, the rotation so far and the elapsed frame time. */
export type WireframeFrameRequest = {
  readonly state: AvatarState;
  readonly rotation: number;
  readonly previousTime: number;
  readonly time: number;
  readonly width: number;
  readonly height: number;
};

type AvatarVisual = {
  readonly colorToken: string;
  readonly lineWidth: number;
  readonly rotationSpeed: number;
  readonly pulse: number;
};

type Vertex = readonly [number, number, number];

type Projection = {
  readonly tilt: number;
  readonly distance: number;
  readonly scale: number;
  readonly centerX: number;
  readonly centerY: number;
};

export const FALLBACK_STROKE_COLOR = '#F4A93D';

const AVATAR_VISUALS: Readonly<Record<AvatarState, AvatarVisual>> = {
  idle: { colorToken: '--accent', lineWidth: 1, rotationSpeed: 0.3, pulse: 0.15 },
  working: { colorToken: '--accent', lineWidth: 1.5, rotationSpeed: 1.2, pulse: 0.25 },
  success: { colorToken: '--success', lineWidth: 1.5, rotationSpeed: 0.6, pulse: 0.4 },
  error: { colorToken: '--danger', lineWidth: 2, rotationSpeed: 0.2, pulse: 0.5 },
  listening: { colorToken: '--accent', lineWidth: 1.5, rotationSpeed: 0.45, pulse: 0.3 },
  celebrating: { colorToken: '--success', lineWidth: 2, rotationSpeed: 1.6, pulse: 0.6 },
};

const GOLDEN_RATIO = (1 + Math.sqrt(5)) / 2;

/** The 12 vertices of a unit icosahedron (golden-ratio rectangles). */
const WIREFRAME_VERTICES: readonly Vertex[] = [
  [-1, GOLDEN_RATIO, 0],
  [1, GOLDEN_RATIO, 0],
  [-1, -GOLDEN_RATIO, 0],
  [1, -GOLDEN_RATIO, 0],
  [0, -1, GOLDEN_RATIO],
  [0, 1, GOLDEN_RATIO],
  [0, -1, -GOLDEN_RATIO],
  [0, 1, -GOLDEN_RATIO],
  [GOLDEN_RATIO, 0, -1],
  [GOLDEN_RATIO, 0, 1],
  [-GOLDEN_RATIO, 0, -1],
  [-GOLDEN_RATIO, 0, 1],
];

/** The 30 edges of the icosahedron, as index pairs into the vertices. */
const WIREFRAME_EDGES: ReadonlyArray<readonly [number, number]> = [
  [0, 11],
  [0, 5],
  [0, 1],
  [0, 7],
  [0, 10],
  [1, 5],
  [5, 11],
  [11, 10],
  [10, 7],
  [7, 1],
  [3, 9],
  [3, 4],
  [3, 2],
  [3, 6],
  [3, 8],
  [4, 9],
  [9, 8],
  [8, 6],
  [6, 2],
  [2, 4],
  [5, 9],
  [11, 4],
  [10, 2],
  [7, 6],
  [1, 8],
  [4, 5],
  [9, 1],
  [8, 7],
  [6, 10],
  [2, 11],
];

/** Rotates around Y, applies the fixed X tilt, then a perspective divide and scale. */
function projectVertex(vertex: Vertex, rotationRadians: number, projection: Projection) {
  const [x, y, z] = vertex;
  const rotatedX = x * Math.cos(rotationRadians) + z * Math.sin(rotationRadians);
  const rotatedZ = -x * Math.sin(rotationRadians) + z * Math.cos(rotationRadians);
  const tiltedY = y * Math.cos(projection.tilt) - rotatedZ * Math.sin(projection.tilt);
  const tiltedZ = y * Math.sin(projection.tilt) + rotatedZ * Math.cos(projection.tilt);
  const perspective = projection.scale / (tiltedZ + projection.distance);
  return {
    x: projection.centerX + rotatedX * perspective,
    y: projection.centerY + tiltedY * perspective,
  };
}

/** Same geometry and per-state choreography as the legacy SPEC-188 renderer, frame by frame. */
export class WireframeAvatarPresenter implements Presenter<
  WireframeFrameRequest,
  WireframeFrameViewModel
> {
  present(request: WireframeFrameRequest): WireframeFrameViewModel {
    const visual = AVATAR_VISUALS[request.state];
    const elapsedSeconds = Math.max(0, (request.time - request.previousTime) / 1000);
    const rotation = request.rotation + visual.rotationSpeed * elapsedSeconds;
    const breathe = 1 + visual.pulse * Math.sin(request.time / 600);
    const projection: Projection = {
      tilt: 0.5,
      distance: 4,
      scale: Math.min(request.width, request.height) * 0.28 * breathe,
      centerX: request.width / 2,
      centerY: request.height / 2,
    };
    const segments = WIREFRAME_EDGES.map(([from, to]) => ({
      from: projectVertex(WIREFRAME_VERTICES[from], rotation, projection),
      to: projectVertex(WIREFRAME_VERTICES[to], rotation, projection),
    }));
    return { rotation, colorToken: visual.colorToken, lineWidth: visual.lineWidth, segments };
  }

  /** The resolved value of the colour token, or the accent fallback when the token is unset. */
  strokeColor(resolvedToken: string): string {
    const color = resolvedToken.trim();
    return color === '' ? FALLBACK_STROKE_COLOR : color;
  }
}
