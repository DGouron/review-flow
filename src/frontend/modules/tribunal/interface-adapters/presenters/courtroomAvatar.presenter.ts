import type {
  CourtroomCamera,
  CourtroomNode,
  Point3D,
  Viewport,
} from '@/frontend/modules/tribunal/entities/courtroomGeometry.js';
import { FLOOR_Y, projectPoint } from '@/frontend/modules/tribunal/entities/courtroomGeometry.js';
import type { TribunalPortraitViewModel } from '@/frontend/modules/tribunal/interface-adapters/viewModels/tribunalPortrait.viewModel.js';
import type { PaintCommand } from '@/frontend/shared/canvas/paintCommand.js';
import type { ScreenPoint } from '@/frontend/shared/canvas/paintRecorder.js';
import { PaintRecorder } from '@/frontend/shared/canvas/paintRecorder.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';

export const DONE_COLOR = '#34d399';
const RING_SEGMENTS = 28;
const FULL_TURN = Math.PI * 2;

/** How one avatar stands out this frame (legacy `lookOf`). */
export type AvatarLook = {
  readonly color: string;
  readonly isSpeaker: boolean;
  readonly isSelected: boolean;
  readonly isFocused: boolean;
  readonly isHighlighted: boolean;
  readonly isActive: boolean;
};

export type AvatarPaintRequest = {
  readonly node: CourtroomNode;
  readonly look: AvatarLook;
  readonly camera: CourtroomCamera;
  readonly viewport: Viewport;
  readonly elapsedMilliseconds: number;
  readonly reducedMotion: boolean;
  /** The portrait to draw, or null while its image is not loaded (a plain disc is drawn). */
  readonly portrait: TribunalPortraitViewModel | null;
};

type GyroRing = {
  readonly radius: number;
  readonly rotation: number;
  readonly tiltX: number;
  readonly tiltZ: number;
  readonly color: string;
  readonly alpha: number;
  readonly lineWidth: number;
};

type Painter = PaintRecorder<TribunalPortraitViewModel>;

function withAlpha(color: string, alphaHex: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(color) ? `${color}${alphaHex}` : color;
}

/** Pedestal, gyro rings, medallion, voice equalizer and done tick of one role (legacy canvas renderer). */
export class CourtroomAvatarPresenter implements Presenter<
  AvatarPaintRequest,
  PaintCommand<TribunalPortraitViewModel>[]
> {
  present(request: AvatarPaintRequest): PaintCommand<TribunalPortraitViewModel>[] {
    const painter: Painter = new PaintRecorder();
    const { node, look, reducedMotion, elapsedMilliseconds } = request;
    this.paintPedestal(painter, request);
    this.paintRings(painter, request);
    const radius = this.paintMedallion(painter, node, look, request.portrait);
    if (look.isSpeaker && !reducedMotion) {
      this.paintEqualizer(painter, node, radius, look.color, elapsedMilliseconds);
    }
    if (node.status === 'done') this.paintDoneTick(painter, node, radius);
    return painter.commands;
  }

  private paintPedestal(painter: Painter, request: AvatarPaintRequest): void {
    const { node, look, camera, viewport } = request;
    const base = projectPoint(
      { x: node.worldPosition.x, y: FLOOR_Y, z: node.worldPosition.z },
      camera,
      viewport,
    );
    const top = { x: node.screenX, y: node.screenY + node.radius };
    painter.save();
    painter.strokeStyle({
      kind: 'linearGradient',
      x0: top.x,
      y0: top.y,
      x1: base.x,
      y1: base.y,
      stops: [
        { offset: 0, color: withAlpha(look.color, '55') },
        { offset: 1, color: withAlpha(look.color, '05') },
      ],
    });
    painter.lineWidth(look.isFocused ? 2 : 1);
    painter.segment(top, base);
    const pedestalRadius = Math.max(14, base.scale * 0.42);
    painter.beginPath();
    painter.ellipse(base, pedestalRadius, pedestalRadius * 0.34);
    painter.strokeStyle(look.isFocused ? look.color : withAlpha(look.color, '44'));
    painter.lineWidth(look.isFocused ? 1.8 : 1);
    painter.stroke();
    if (look.isActive && !request.reducedMotion) {
      const pulse = (request.elapsedMilliseconds % 1900) / 1900;
      const spread = 1 + pulse * 0.95;
      painter.beginPath();
      painter.ellipse(base, pedestalRadius * spread, pedestalRadius * 0.34 * spread);
      painter.strokeStyle(look.color);
      painter.globalAlpha((1 - pulse) * 0.6);
      painter.lineWidth(1.5);
      painter.stroke();
    }
    painter.restore();
  }

  private paintRings(painter: Painter, request: AvatarPaintRequest): void {
    const { node, look } = request;
    const spin = look.isSpeaker ? 0.0022 : node.status === 'running' ? 0.0014 : 0.00055;
    const rotation = request.reducedMotion
      ? 0.4
      : request.elapsedMilliseconds * spin + node.worldPosition.x;
    const radius = (node.isPresiding ? 0.66 : 0.58) * (look.isHighlighted ? 1.08 : 1);
    const strong = look.isSpeaker || look.isSelected;
    this.paintGyroRing(painter, request, {
      radius,
      rotation,
      tiltX: 0.58,
      tiltZ: 0.25,
      color: look.color,
      alpha: strong ? 0.9 : 0.42,
      lineWidth: strong ? 1.9 : 1.15,
    });
    this.paintGyroRing(painter, request, {
      radius: radius * 0.88,
      rotation: -rotation * 0.78,
      tiltX: -0.52,
      tiltZ: -0.35,
      color: look.color,
      alpha: strong ? 0.65 : 0.24,
      lineWidth: 1.1,
    });
  }

  private paintGyroRing(painter: Painter, request: AvatarPaintRequest, ring: GyroRing): void {
    const center = request.node.worldPosition;
    const cosY = Math.cos(ring.rotation);
    const sinY = Math.sin(ring.rotation);
    const cosX = Math.cos(ring.tiltX);
    const sinX = Math.sin(ring.tiltX);
    const cosZ = Math.cos(ring.tiltZ);
    const sinZ = Math.sin(ring.tiltZ);
    const points: ScreenPoint[] = [];
    for (let step = 0; step <= RING_SEGMENTS; step += 1) {
      const angle = (step / RING_SEGMENTS) * FULL_TURN;
      const localX = Math.cos(angle) * ring.radius;
      const localY = Math.sin(angle) * ring.radius;
      const rolledX = localX * cosZ - localY * sinZ;
      const rolledY = localX * sinZ + localY * cosZ;
      const tiltedY = rolledY * cosX;
      const tiltedZ = rolledY * sinX;
      const point: Point3D = {
        x: center.x + rolledX * cosY - tiltedZ * sinY,
        y: center.y + tiltedY,
        z: center.z + rolledX * sinY + tiltedZ * cosY,
      };
      points.push(projectPoint(point, request.camera, request.viewport));
    }
    painter.save();
    painter.strokeStyle(ring.color);
    painter.globalAlpha(ring.alpha);
    painter.lineWidth(ring.lineWidth);
    painter.shadowColor(ring.color);
    painter.shadowBlur(10);
    painter.beginPath();
    painter.polyline(points);
    painter.stroke();
    painter.restore();
  }

  private paintMedallion(
    painter: Painter,
    node: CourtroomNode,
    look: AvatarLook,
    portrait: TribunalPortraitViewModel | null,
  ): number {
    const radius = node.radius * (look.isHighlighted ? 1.08 : 1);
    painter.save();
    if (look.isFocused) {
      painter.shadowColor(look.color);
      painter.shadowBlur(look.isSpeaker ? 24 : 14);
    }
    if (portrait) {
      painter.globalAlpha(node.status === 'idle' && !look.isFocused ? 0.62 : 1);
      painter.drawImage(
        portrait,
        node.screenX - radius,
        node.screenY - radius,
        radius * 2,
        radius * 2,
      );
    } else {
      painter.beginPath();
      painter.fillStyle('#0f1320');
      painter.strokeStyle(look.color);
      painter.lineWidth(2);
      painter.circle({ x: node.screenX, y: node.screenY }, radius);
      painter.fill();
      painter.stroke();
    }
    painter.restore();
    return radius;
  }

  private paintEqualizer(
    painter: Painter,
    node: CourtroomNode,
    radius: number,
    color: string,
    elapsedMilliseconds: number,
  ): void {
    painter.save();
    painter.strokeStyle(color);
    painter.shadowColor(color);
    painter.shadowBlur(12);
    painter.lineWidth(2.2);
    for (let bar = 0; bar < 12; bar += 1) {
      const angle = (bar / 12) * FULL_TURN + elapsedMilliseconds * 0.0012;
      const amplitude = 4 + Math.abs(Math.sin(elapsedMilliseconds * 0.011 + bar * 1.3)) * 8;
      painter.segment(
        {
          x: node.screenX + Math.cos(angle) * (radius + 4),
          y: node.screenY + Math.sin(angle) * (radius + 4),
        },
        {
          x: node.screenX + Math.cos(angle) * (radius + 4 + amplitude),
          y: node.screenY + Math.sin(angle) * (radius + 4 + amplitude),
        },
      );
    }
    painter.restore();
  }

  private paintDoneTick(painter: Painter, node: CourtroomNode, radius: number): void {
    const x = node.screenX + radius * 0.72;
    const y = node.screenY - radius * 0.72;
    painter.save();
    painter.beginPath();
    painter.fillStyle('#0b0e17');
    painter.strokeStyle(DONE_COLOR);
    painter.lineWidth(1.8);
    painter.circle({ x, y }, 8.5);
    painter.fill();
    painter.stroke();
    painter.beginPath();
    painter.lineWidth(2);
    painter.moveTo({ x: x - 3.5, y });
    painter.lineTo({ x: x - 1, y: y + 2.8 });
    painter.lineTo({ x: x + 4, y: y - 2.8 });
    painter.stroke();
    painter.restore();
  }
}
