import type { PaintCommand, PaintStyle } from '@/frontend/shared/canvas/paintCommand.js';

export type ScreenPoint = { readonly x: number; readonly y: number };

const FULL_TURN = Math.PI * 2;

/** Mirrors the 2D context calls a scene makes, recording them as paint commands. */
export class PaintRecorder<ImageReference> {
  readonly commands: PaintCommand<ImageReference>[] = [];

  save(): void {
    this.commands.push({ kind: 'save' });
  }

  restore(): void {
    this.commands.push({ kind: 'restore' });
  }

  clearRect(width: number, height: number): void {
    this.commands.push({ kind: 'clearRect', x: 0, y: 0, width, height });
  }

  fillRect(width: number, height: number): void {
    this.commands.push({ kind: 'fillRect', x: 0, y: 0, width, height });
  }

  fillStyle(style: PaintStyle): void {
    this.commands.push({ kind: 'fillStyle', style });
  }

  strokeStyle(style: PaintStyle): void {
    this.commands.push({ kind: 'strokeStyle', style });
  }

  lineWidth(value: number): void {
    this.commands.push({ kind: 'lineWidth', value });
  }

  globalAlpha(value: number): void {
    this.commands.push({ kind: 'globalAlpha', value });
  }

  shadowColor(color: string): void {
    this.commands.push({ kind: 'shadowColor', value: color });
  }

  shadowBlur(blur: number): void {
    this.commands.push({ kind: 'shadowBlur', value: blur });
  }

  font(font: string): void {
    this.commands.push({ kind: 'font', value: font });
  }

  lineDash(segments: readonly number[]): void {
    this.commands.push({ kind: 'lineDash', segments });
  }

  beginPath(): void {
    this.commands.push({ kind: 'beginPath' });
  }

  fill(): void {
    this.commands.push({ kind: 'fill' });
  }

  stroke(): void {
    this.commands.push({ kind: 'stroke' });
  }

  moveTo(point: ScreenPoint): void {
    this.commands.push({ kind: 'moveTo', x: point.x, y: point.y });
  }

  lineTo(point: ScreenPoint): void {
    this.commands.push({ kind: 'lineTo', x: point.x, y: point.y });
  }

  /** Moves to the first point, then lines through the others (no `beginPath`, no `stroke`). */
  polyline(points: readonly ScreenPoint[]): void {
    points.forEach((point, index) => (index === 0 ? this.moveTo(point) : this.lineTo(point)));
  }

  /** `beginPath`, `moveTo`, `lineTo`, `stroke`. */
  segment(from: ScreenPoint, to: ScreenPoint): void {
    this.beginPath();
    this.moveTo(from);
    this.lineTo(to);
    this.stroke();
  }

  /** A full-turn `arc`. */
  circle(center: ScreenPoint, radius: number): void {
    this.commands.push({
      kind: 'arc',
      x: center.x,
      y: center.y,
      radius,
      startAngle: 0,
      endAngle: FULL_TURN,
    });
  }

  /** A full-turn, unrotated `ellipse`. */
  ellipse(center: ScreenPoint, radiusX: number, radiusY: number): void {
    this.commands.push({
      kind: 'ellipse',
      x: center.x,
      y: center.y,
      radiusX,
      radiusY,
      startAngle: 0,
      endAngle: FULL_TURN,
    });
  }

  roundRect(x: number, y: number, width: number, height: number, radius: number): void {
    this.commands.push({ kind: 'roundRect', x, y, width, height, radius });
  }

  fillText(text: string, x: number, y: number): void {
    this.commands.push({ kind: 'fillText', text, x, y });
  }

  drawImage(image: ImageReference, x: number, y: number, width: number, height: number): void {
    this.commands.push({ kind: 'drawImage', image, x, y, width, height });
  }
}
