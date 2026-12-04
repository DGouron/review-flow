export type CanvasPoint = {
  readonly x: number;
  readonly y: number;
};

/** What the drawing controller strokes for one frame of the wireframe avatar. */
export type WireframeFrameViewModel = {
  readonly rotation: number;
  readonly colorToken: string;
  readonly lineWidth: number;
  readonly segments: ReadonlyArray<{ readonly from: CanvasPoint; readonly to: CanvasPoint }>;
};
