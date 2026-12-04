import type {
  CourtroomCamera,
  HitArea,
  Viewport,
} from '@/frontend/modules/tribunal/entities/courtroomGeometry.js';
import {
  defaultCamera,
  orbitCamera,
  pickAvatar,
  zoomCamera,
} from '@/frontend/modules/tribunal/entities/courtroomGeometry.js';
import type { TribunalRole } from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import type { CourtroomFramePresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/courtroomFrame.presenter.js';
import type { CourtroomSceneViewModel } from '@/frontend/modules/tribunal/interface-adapters/viewModels/tribunalPage.viewModel.js';
import type { TribunalPortraitViewModel } from '@/frontend/modules/tribunal/interface-adapters/viewModels/tribunalPortrait.viewModel.js';
import { tribunalPortraitView } from '@/frontend/modules/tribunal/interface-adapters/views/tribunalPortrait.view.js';
import { replayPaintCommands } from '@/frontend/shared/canvas/paintReplay.js';
import type { AnimationFrames } from '@/frontend/shared/foundation/animationFrames.js';
import type {
  CanvasPointer,
  CanvasWheel,
  ImageLoader,
  InteractiveCanvas,
  PaintContext,
} from '@/frontend/shared/foundation/paintCanvasSeam.js';

const MAXIMUM_PIXEL_RATIO = 2;
const DRAG_THRESHOLD_PIXELS = 3;

export type CourtroomCanvasDependencies<Image> = {
  presenter: CourtroomFramePresenter;
  animationFrames: AnimationFrames;
  images: ImageLoader<Image>;
  /** `window.devicePixelRatio`. */
  pixelRatio: () => number;
};

export type CourtroomCanvasMount<Image> = {
  readonly canvas: InteractiveCanvas<Image>;
  readonly scene: CourtroomSceneViewModel;
  readonly reducedMotion: boolean;
  readonly onSelectRole: (role: TribunalRole) => void;
};

export type CourtroomAnimation = {
  resetCamera(): void;
  stop(): void;
};

function portraitKey(portrait: TribunalPortraitViewModel): string {
  return `${portrait.body}|${portrait.color}|${portrait.size}`;
}

function portraitDataUri(portrait: TribunalPortraitViewModel): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(tribunalPortraitView(portrait).toString())}`;
}

/** One running drawing: the camera, the pointer gesture and the frame loop bookkeeping. */
class CourtroomDrawing<Image> implements CourtroomAnimation {
  private camera: CourtroomCamera;
  private hoveredRole: TribunalRole | null = null;
  private hitAreas: readonly HitArea[] = [];
  private frameHandle: number | null = null;
  private dragging = false;
  private moved = false;
  private lastPointer: CanvasPointer = { clientX: 0, clientY: 0 };
  private readonly portraitImages = new Map<string, Image>();
  private readonly context: PaintContext<Image> | null;
  private readonly startTime: number;
  private readonly unbinds: Array<() => void>;

  constructor(
    private readonly dependencies: CourtroomCanvasDependencies<Image>,
    private readonly mounted: CourtroomCanvasMount<Image>,
  ) {
    const { canvas } = mounted;
    this.context = canvas.getContext('2d');
    this.camera = { ...defaultCamera(), autoOrbit: mounted.scene.autoOrbit };
    this.startTime = dependencies.animationFrames.now();
    this.unbinds = [
      canvas.onPointer('pointerdown', (pointer) => this.pointerDown(pointer)),
      canvas.onPointer('pointermove', (pointer) => this.pointerMove(pointer)),
      canvas.onPointer('pointerup', (pointer) => this.pointerUp(pointer)),
      canvas.onWheel((wheel) => this.wheel(wheel)),
    ];
    if (mounted.reducedMotion) this.renderFrame(this.startTime);
    else this.requestFrame();
  }

  resetCamera(): void {
    this.camera = defaultCamera();
    this.redrawWhenStatic();
  }

  stop(): void {
    if (this.frameHandle !== null) this.dependencies.animationFrames.cancel(this.frameHandle);
    this.frameHandle = null;
    for (const unbind of this.unbinds) unbind();
  }

  private requestFrame(): void {
    this.frameHandle = this.dependencies.animationFrames.request((time) => this.renderFrame(time));
  }

  private redrawWhenStatic(): void {
    if (this.mounted.reducedMotion) this.renderFrame(this.dependencies.animationFrames.now());
  }

  private renderFrame(time: number): void {
    const { context } = this;
    if (!context) return;
    const { scene, reducedMotion } = this.mounted;
    const viewport = this.syncBackingStore(context);
    const frame = this.dependencies.presenter.present({
      roles: scene.roles,
      camera: this.camera,
      viewport,
      elapsedMilliseconds: time - this.startTime,
      reducedMotion,
      activeArcs: scene.activeArcs,
      selectedRole: scene.selectedRole,
      activeSpeakerRole: scene.activeSpeakerRole,
      hoveredRole: this.hoveredRole,
      portraitImageReady: (portrait) => this.portraitImageReady(portrait),
      textWidth: (text, font) => {
        context.font = font;
        return context.measureText(text).width;
      },
    });
    this.hitAreas = frame.hitAreas;
    replayPaintCommands(context, frame.commands, (portrait) => this.portraitImageOf(portrait));
    if (!reducedMotion) this.requestFrame();
  }

  private syncBackingStore(context: PaintContext<Image>): Viewport {
    const { canvas } = this.mounted;
    const box = canvas.box();
    const ratio = Math.min(this.dependencies.pixelRatio() || 1, MAXIMUM_PIXEL_RATIO);
    const width = box && box.width > 0 ? Math.round(box.width) : canvas.width;
    const height = box && box.height > 0 ? Math.round(box.height) : canvas.height;
    if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
    if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    return { width, height };
  }

  private portraitImageReady(portrait: TribunalPortraitViewModel): boolean {
    const key = portraitKey(portrait);
    let image = this.portraitImages.get(key);
    if (image === undefined) {
      image = this.dependencies.images.load(portraitDataUri(portrait));
      this.portraitImages.set(key, image);
    }
    return this.dependencies.images.isReady(image);
  }

  private portraitImageOf(portrait: TribunalPortraitViewModel): Image | null {
    return this.portraitImages.get(portraitKey(portrait)) ?? null;
  }

  private pointInCanvas(pointer: CanvasPointer): { x: number; y: number } {
    const box = this.mounted.canvas.box();
    return { x: pointer.clientX - (box?.left ?? 0), y: pointer.clientY - (box?.top ?? 0) };
  }

  private pickAt(pointer: CanvasPointer): TribunalRole | null {
    const point = this.pointInCanvas(pointer);
    return pickAvatar(this.hitAreas, point.x, point.y);
  }

  private pointerDown(pointer: CanvasPointer): void {
    this.dragging = true;
    this.moved = false;
    this.lastPointer = pointer;
  }

  private pointerMove(pointer: CanvasPointer): void {
    if (!this.dragging) {
      this.hoveredRole = this.pickAt(pointer);
      this.mounted.canvas.setCursor(this.hoveredRole ? 'pointer' : 'grab');
      return;
    }
    const deltaX = pointer.clientX - this.lastPointer.clientX;
    const deltaY = pointer.clientY - this.lastPointer.clientY;
    if (Math.abs(deltaX) + Math.abs(deltaY) > DRAG_THRESHOLD_PIXELS) this.moved = true;
    this.lastPointer = pointer;
    this.camera = orbitCamera(this.camera, deltaX, deltaY);
    this.redrawWhenStatic();
  }

  private pointerUp(pointer: CanvasPointer): void {
    if (!this.dragging) return;
    this.dragging = false;
    if (this.moved) return;
    const picked = this.pickAt(pointer);
    if (picked) this.mounted.onSelectRole(picked);
  }

  private wheel(wheel: CanvasWheel): void {
    wheel.preventDefault();
    this.camera = zoomCamera(this.camera, wheel.deltaY);
    this.redrawWhenStatic();
  }
}

/** Canvas drawing adapter: a frame loop that replays the frame presenter's paint commands. */
export class CourtroomCanvasController<Image> {
  constructor(private readonly dependencies: CourtroomCanvasDependencies<Image>) {}

  mount(mounted: CourtroomCanvasMount<Image>): CourtroomAnimation {
    return new CourtroomDrawing(this.dependencies, mounted);
  }
}
