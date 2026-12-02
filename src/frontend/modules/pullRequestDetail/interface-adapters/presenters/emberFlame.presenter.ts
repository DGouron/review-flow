import type { EmberAvatarState } from '@/frontend/modules/pullRequestDetail/entities/emberConversation.js';
import type { FlameProjection } from '@/frontend/modules/pullRequestDetail/entities/emberFlame.js';
import {
  buildFlameWireframe,
  emberRadiusFactor,
  emberSwayOffset,
  emberVisualOf,
  projectFlameVertex,
} from '@/frontend/modules/pullRequestDetail/entities/emberFlame.js';
import type { EmberFlameFrameViewModel } from '@/frontend/modules/pullRequestDetail/interface-adapters/viewModels/emberFlameFrame.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';

/** One animation frame: the avatar state and the milliseconds since the loop started. */
export type EmberFlameFrameRequest = {
  readonly state: EmberAvatarState;
  readonly elapsedMilliseconds: number;
  readonly width: number;
  readonly height: number;
};

export const FALLBACK_STROKE_COLOR = '#F4A93D';

const FLAME = buildFlameWireframe(7, 10);

/** Legacy `emberAvatarRenderer` drawing decisions, frame by frame. */
export class EmberFlamePresenter implements Presenter<
  EmberFlameFrameRequest,
  EmberFlameFrameViewModel
> {
  present(request: EmberFlameFrameRequest): EmberFlameFrameViewModel {
    const elapsed = request.elapsedMilliseconds;
    const visual = emberVisualOf(request.state);
    const rotation = (elapsed * visual.rotationSpeed) / 1000;
    const sway = emberSwayOffset(visual, elapsed);
    const projection: FlameProjection = {
      tilt: 0.12,
      distance: 4,
      scale: Math.min(request.width, request.height) * 0.55 * emberRadiusFactor(visual, elapsed),
      centerX: request.width / 2,
      centerY: request.height / 2,
    };
    return {
      colorToken: visual.colorToken,
      lineWidth: visual.lineWidth,
      glow: visual.glow,
      segments: FLAME.edges.map(([from, to]) => ({
        from: projectFlameVertex(FLAME.vertices[from], rotation, sway, projection),
        to: projectFlameVertex(FLAME.vertices[to], rotation, sway, projection),
      })),
    };
  }

  /** The resolved colour token, or the accent fallback when the token is unset. */
  strokeColor(resolvedToken: string): string {
    const color = resolvedToken.trim();
    return color === '' ? FALLBACK_STROKE_COLOR : color;
  }
}
