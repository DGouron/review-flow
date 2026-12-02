import type { EmberAvatarState } from '@/frontend/modules/pullRequestDetail/entities/emberConversation.js';
import type { EmberFlamePresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/emberFlame.presenter.js';
import type { EmberFlameFrameViewModel } from '@/frontend/modules/pullRequestDetail/interface-adapters/viewModels/emberFlameFrame.viewModel.js';
import type { AnimationFrames } from '@/frontend/shared/foundation/animationFrames.js';
import type { StrokeContext } from '@/frontend/shared/foundation/canvasSeam.js';

/** The stroke slice of a 2D context plus the round caps and the warm glow of the flame. */
export interface GlowStrokeContext extends StrokeContext {
  lineCap: CanvasLineCap;
  shadowColor: string;
  shadowBlur: number;
}

/** A canvas element satisfies it structurally; tests pass a recording fake. */
export interface GlowStrokeCanvas {
  readonly width: number;
  readonly height: number;
  getContext(contextId: '2d'): GlowStrokeContext | null;
}

export type EmberAvatarAnimation = {
  show(state: EmberAvatarState): void;
  stop(): void;
};

export type EmberAvatarControllerDependencies = {
  readonly presenter: EmberFlamePresenter;
  readonly animationFrames: AnimationFrames;
  /** Resolves a CSS custom property on the canvas (`getComputedStyle`). */
  readonly readCssVariable: (name: string) => string;
};

class FlameAnimation implements EmberAvatarAnimation {
  private frameHandle: number | null = null;
  private readonly startTime: number;
  private readonly context: GlowStrokeContext | null;

  constructor(
    private readonly dependencies: EmberAvatarControllerDependencies,
    private readonly canvas: GlowStrokeCanvas,
    private state: EmberAvatarState,
  ) {
    this.context = canvas.getContext('2d');
    this.startTime = dependencies.animationFrames.now();
    this.requestFrame();
  }

  show(state: EmberAvatarState): void {
    this.state = state;
  }

  stop(): void {
    if (this.frameHandle !== null) this.dependencies.animationFrames.cancel(this.frameHandle);
    this.frameHandle = null;
  }

  private requestFrame(): void {
    this.frameHandle = this.dependencies.animationFrames.request((time) => this.drawFrame(time));
  }

  private drawFrame(time: number): void {
    if (this.context === null) return;
    const frame = this.dependencies.presenter.present({
      state: this.state,
      elapsedMilliseconds: time - this.startTime,
      width: this.canvas.width,
      height: this.canvas.height,
    });
    this.stroke(this.context, frame);
    this.requestFrame();
  }

  private stroke(context: GlowStrokeContext, frame: EmberFlameFrameViewModel): void {
    const { presenter, readCssVariable } = this.dependencies;
    context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const color = presenter.strokeColor(readCssVariable(frame.colorToken));
    context.lineWidth = frame.lineWidth;
    context.lineCap = 'round';
    context.strokeStyle = color;
    context.shadowColor = color;
    context.shadowBlur = frame.glow;
    context.beginPath();
    for (const segment of frame.segments) {
      context.moveTo(segment.from.x, segment.from.y);
      context.lineTo(segment.to.x, segment.to.y);
    }
    context.stroke();
  }
}

/** Legacy `mountEmberAvatar`: an animation-frame loop stroking the flame the presenter computes. */
export class EmberAvatarController {
  constructor(private readonly dependencies: EmberAvatarControllerDependencies) {}

  mount(canvas: GlowStrokeCanvas, initialState: EmberAvatarState): EmberAvatarAnimation {
    return new FlameAnimation(this.dependencies, canvas, initialState);
  }
}
