import type { PaintCommand, PaintStyle } from '@/frontend/shared/canvas/paintCommand.js';
import type { PaintContext } from '@/frontend/shared/foundation/paintCanvasSeam.js';

function paintOf<Image>(context: PaintContext<Image>, style: PaintStyle): string | CanvasGradient {
  if (typeof style === 'string') return style;
  const gradient =
    style.kind === 'linearGradient'
      ? context.createLinearGradient(style.x0, style.y0, style.x1, style.y1)
      : context.createRadialGradient(
          style.x0,
          style.y0,
          style.radius0,
          style.x1,
          style.y1,
          style.radius1,
        );
  for (const stop of style.stops) gradient.addColorStop(stop.offset, stop.color);
  return gradient;
}

function applyState<Image, ImageReference>(
  context: PaintContext<Image>,
  command: PaintCommand<ImageReference>,
): boolean {
  switch (command.kind) {
    case 'save':
      context.save();
      return true;
    case 'restore':
      context.restore();
      return true;
    case 'fillStyle':
      context.fillStyle = paintOf(context, command.style);
      return true;
    case 'strokeStyle':
      context.strokeStyle = paintOf(context, command.style);
      return true;
    case 'lineWidth':
      context.lineWidth = command.value;
      return true;
    case 'globalAlpha':
      context.globalAlpha = command.value;
      return true;
    case 'shadowBlur':
      context.shadowBlur = command.value;
      return true;
    case 'shadowColor':
      context.shadowColor = command.value;
      return true;
    case 'font':
      context.font = command.value;
      return true;
    case 'lineDash':
      context.setLineDash([...command.segments]);
      return true;
    default:
      return false;
  }
}

function applyPath<Image, ImageReference>(
  context: PaintContext<Image>,
  command: PaintCommand<ImageReference>,
): boolean {
  switch (command.kind) {
    case 'beginPath':
      context.beginPath();
      return true;
    case 'moveTo':
      context.moveTo(command.x, command.y);
      return true;
    case 'lineTo':
      context.lineTo(command.x, command.y);
      return true;
    case 'arc':
      context.arc(command.x, command.y, command.radius, command.startAngle, command.endAngle);
      return true;
    case 'ellipse': {
      const { x, y, radiusX, radiusY, startAngle, endAngle } = command;
      context.ellipse(x, y, radiusX, radiusY, 0, startAngle, endAngle);
      return true;
    }
    case 'roundRect':
      context.roundRect(command.x, command.y, command.width, command.height, command.radius);
      return true;
    default:
      return false;
  }
}

function applyDrawing<Image, ImageReference>(
  context: PaintContext<Image>,
  command: PaintCommand<ImageReference>,
  resolveImage: (reference: ImageReference) => Image | null,
): void {
  switch (command.kind) {
    case 'clearRect':
      return context.clearRect(command.x, command.y, command.width, command.height);
    case 'fillRect':
      return context.fillRect(command.x, command.y, command.width, command.height);
    case 'fill':
      return context.fill();
    case 'stroke':
      return context.stroke();
    case 'fillText':
      return context.fillText(command.text, command.x, command.y);
    case 'drawImage': {
      const image = resolveImage(command.image);
      if (image === null) return;
      return context.drawImage(image, command.x, command.y, command.width, command.height);
    }
  }
}

/** Replays recorded paint commands onto a 2D context, in order; unresolved images are skipped. */
export function replayPaintCommands<Image, ImageReference>(
  context: PaintContext<Image>,
  commands: readonly PaintCommand<ImageReference>[],
  resolveImage: (reference: ImageReference) => Image | null,
): void {
  for (const command of commands) {
    const applied = applyState(context, command) || applyPath(context, command);
    if (!applied) applyDrawing(context, command, resolveImage);
  }
}
