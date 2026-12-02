import type { AvatarState } from '@/frontend/modules/setupWizard/entities/avatarState.js';
import type { WireframeAvatarPresenter } from '@/frontend/modules/setupWizard/interface-adapters/presenters/wireframeAvatar.presenter.js';
import type { WireframeFrameViewModel } from '@/frontend/modules/setupWizard/interface-adapters/viewModels/wireframeFrame.viewModel.js';
import type { AnimationFrames } from '@/frontend/shared/foundation/animationFrames.js';
import type { StrokeCanvas, StrokeContext } from '@/frontend/shared/foundation/canvasSeam.js';

export type AvatarAnimation = {
  show(state: AvatarState): void;
  stop(): void;
};

export type WireframeAvatarControllerDependencies = {
  presenter: WireframeAvatarPresenter;
  animationFrames: AnimationFrames;
  /** Resolves a CSS custom property on the canvas (`getComputedStyle`). */
  readCssVariable: (name: string) => string;
};

/** One running loop; it only keeps the bookkeeping (state shown, rotation, last frame time). */
class WireframeAnimation implements AvatarAnimation {
  private rotation = 0;
  private previousTime: number;
  private frameHandle: number | null = null;
  private readonly context: StrokeContext | null;

  constructor(
    private readonly dependencies: WireframeAvatarControllerDependencies,
    private readonly canvas: StrokeCanvas,
    private state: AvatarState,
  ) {
    this.context = canvas.getContext('2d');
    this.previousTime = dependencies.animationFrames.now();
    this.requestFrame();
  }

  show(state: AvatarState): void {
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
      rotation: this.rotation,
      previousTime: this.previousTime,
      time,
      width: this.canvas.width,
      height: this.canvas.height,
    });
    this.rotation = frame.rotation;
    this.previousTime = time;
    this.stroke(this.context, frame);
    this.requestFrame();
  }

  private stroke(context: StrokeContext, frame: WireframeFrameViewModel): void {
    const { presenter, readCssVariable } = this.dependencies;
    context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    context.lineWidth = frame.lineWidth;
    context.strokeStyle = presenter.strokeColor(readCssVariable(frame.colorToken));
    context.beginPath();
    for (const segment of frame.segments) {
      context.moveTo(segment.from.x, segment.from.y);
      context.lineTo(segment.to.x, segment.to.y);
    }
    context.stroke();
  }
}

/** Canvas drawing adapter: an animation-frame loop that strokes the frame the presenter computes. */
export class WireframeAvatarController {
  constructor(private readonly dependencies: WireframeAvatarControllerDependencies) {}

  mount(canvas: StrokeCanvas, initialState: AvatarState): AvatarAnimation {
    return new WireframeAnimation(this.dependencies, canvas, initialState);
  }
}
