import type {
  CanvasCommand,
  CanvasPaint,
  CanvasScene,
} from '@/frontend/shared/charts/canvasScene.js';

/** The canvas 2D calls a scene replays; a real `CanvasRenderingContext2D` satisfies it. */
export type CanvasDrawingContext = Pick<
  CanvasRenderingContext2D,
  | 'fillStyle'
  | 'strokeStyle'
  | 'lineWidth'
  | 'setLineDash'
  | 'lineJoin'
  | 'lineCap'
  | 'font'
  | 'textAlign'
  | 'textBaseline'
  | 'beginPath'
  | 'closePath'
  | 'moveTo'
  | 'lineTo'
  | 'bezierCurveTo'
  | 'arc'
  | 'arcTo'
  | 'fill'
  | 'stroke'
  | 'fillText'
  | 'createLinearGradient'
  | 'scale'
  | 'save'
  | 'restore'
  | 'clip'
  | 'roundRect'
  | 'fillRect'
>;

/** The part of an `HTMLCanvasElement` a chart needs: its card width, its pixel size and its 2D context. */
export interface ChartCanvas {
  width: number;
  height: number;
  readonly style: { width: string; height: string };
  readonly parentElement: { readonly clientWidth: number } | null;
  getContext(contextId: '2d'): CanvasDrawingContext | null;
}

const CARD_PADDING = 24;
const DEFAULT_CHART_WIDTH = 460;

export function chartWidthOf(canvas: ChartCanvas): number {
  const cardWidth = canvas.parentElement?.clientWidth;
  return cardWidth ? cardWidth - CARD_PADDING : DEFAULT_CHART_WIDTH;
}

function paintOf(context: CanvasDrawingContext, paint: CanvasPaint): string | CanvasGradient {
  if (typeof paint === 'string') return paint;
  const gradient = context.createLinearGradient(paint.x0, paint.y0, paint.x1, paint.y1);
  for (const stop of paint.stops) gradient.addColorStop(stop.offset, stop.color);
  return gradient;
}

function applyLineStyle(context: CanvasDrawingContext, command: CanvasCommand): boolean {
  switch (command.kind) {
    case 'fillStyle':
      context.fillStyle = paintOf(context, command.paint);
      return true;
    case 'strokeStyle':
      context.strokeStyle = command.color;
      return true;
    case 'lineWidth':
      context.lineWidth = command.width;
      return true;
    case 'lineDash':
      context.setLineDash([...command.segments]);
      return true;
    case 'lineJoin':
      context.lineJoin = command.join;
      return true;
    case 'lineCap':
      context.lineCap = command.cap;
      return true;
    default:
      return false;
  }
}

function applyTextStyle(context: CanvasDrawingContext, command: CanvasCommand): boolean {
  switch (command.kind) {
    case 'font':
      context.font = command.font;
      return true;
    case 'textAlign':
      context.textAlign = command.align;
      return true;
    case 'textBaseline':
      context.textBaseline = command.baseline;
      return true;
    default:
      return false;
  }
}

function applyPath(context: CanvasDrawingContext, command: CanvasCommand): boolean {
  switch (command.kind) {
    case 'beginPath':
      context.beginPath();
      return true;
    case 'closePath':
      context.closePath();
      return true;
    case 'moveTo':
      context.moveTo(command.x, command.y);
      return true;
    case 'lineTo':
      context.lineTo(command.x, command.y);
      return true;
    case 'bezierCurveTo': {
      const { control1X, control1Y, control2X, control2Y, x, y } = command;
      context.bezierCurveTo(control1X, control1Y, control2X, control2Y, x, y);
      return true;
    }
    default:
      return false;
  }
}

function applyShapeOrDrawing(context: CanvasDrawingContext, command: CanvasCommand): void {
  switch (command.kind) {
    case 'arc':
      return context.arc(
        command.x,
        command.y,
        command.radius,
        command.startAngle,
        command.endAngle,
      );
    case 'arcTo':
      return context.arcTo(command.x1, command.y1, command.x2, command.y2, command.radius);
    case 'fill':
      return context.fill();
    case 'stroke':
      return context.stroke();
    case 'fillText':
      return context.fillText(command.text, command.x, command.y);
    case 'save':
      return context.save();
    case 'restore':
      return context.restore();
    case 'clip':
      return context.clip();
    case 'roundRect':
      return context.roundRect(command.x, command.y, command.width, command.height, command.radius);
    case 'fillRect':
      return context.fillRect(command.x, command.y, command.width, command.height);
  }
}

export function replayCanvasCommands(
  context: CanvasDrawingContext,
  commands: readonly CanvasCommand[],
): void {
  for (const command of commands) {
    const applied =
      applyLineStyle(context, command) ||
      applyTextStyle(context, command) ||
      applyPath(context, command);
    if (!applied) applyShapeOrDrawing(context, command);
  }
}

/**
 * Sizes the canvas for its card and the device pixel ratio (which resets the context), then draws
 * the scene computed for that width — the legacy `setupHiDpiCanvas` sequence.
 */
export function paintChart(
  canvas: ChartCanvas,
  pixelRatio: number,
  sceneOfWidth: (width: number) => CanvasScene,
): void {
  const context = canvas.getContext('2d');
  if (!context) return;
  const scene = sceneOfWidth(chartWidthOf(canvas));
  canvas.width = scene.width * pixelRatio;
  canvas.height = scene.height * pixelRatio;
  canvas.style.width = `${scene.width}px`;
  canvas.style.height = `${scene.height}px`;
  context.scale(pixelRatio, pixelRatio);
  replayCanvasCommands(context, scene.commands);
}
