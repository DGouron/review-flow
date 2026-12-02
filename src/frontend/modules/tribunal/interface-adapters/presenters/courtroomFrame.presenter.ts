import type { MessageArc } from '@/frontend/modules/tribunal/entities/courtroom.js';
import type {
  CourtroomCamera,
  CourtroomNode,
  Point3D,
  Viewport,
} from '@/frontend/modules/tribunal/entities/courtroomGeometry.js';
import {
  COURTROOM_LINKS,
  FLOOR_Y,
  arcPoint,
  layoutCourtroom,
  projectPoint,
} from '@/frontend/modules/tribunal/entities/courtroomGeometry.js';
import type {
  TribunalRole,
  TribunalRoleSnapshot,
} from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import type {
  AvatarLook,
  CourtroomAvatarPresenter,
} from '@/frontend/modules/tribunal/interface-adapters/presenters/courtroomAvatar.presenter.js';
import { DONE_COLOR } from '@/frontend/modules/tribunal/interface-adapters/presenters/courtroomAvatar.presenter.js';
import type { TribunalPortraitPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/tribunalPortrait.presenter.js';
import type { CourtroomFrameViewModel } from '@/frontend/modules/tribunal/interface-adapters/viewModels/courtroomFrame.viewModel.js';
import type { TribunalPortraitViewModel } from '@/frontend/modules/tribunal/interface-adapters/viewModels/tribunalPortrait.viewModel.js';
import { PaintRecorder } from '@/frontend/shared/canvas/paintRecorder.js';
import type { ScreenPoint } from '@/frontend/shared/canvas/paintRecorder.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

export const PLATE_FONT = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
const WARNING_COLOR = '#fbbf24';
const IDLE_DOT_COLOR = '#64748b';
const ARC_SEGMENTS = 24;
const FLOOR_RING_SEGMENTS = 56;
const CANVAS_PORTRAIT_SIZE = 128;
const FULL_TURN = Math.PI * 2;

export type CourtroomFrameRequest = {
  readonly roles: readonly TribunalRoleSnapshot[];
  readonly camera: CourtroomCamera;
  readonly viewport: Viewport;
  /** Frame time minus the loop start time (ignored under reduced motion). */
  readonly elapsedMilliseconds: number;
  readonly reducedMotion: boolean;
  readonly activeArcs: readonly MessageArc[];
  readonly selectedRole: TribunalRole | null;
  readonly activeSpeakerRole: TribunalRole | null;
  readonly hoveredRole: TribunalRole | null;
  /** Whether the portrait image can be drawn yet; asking starts loading it. */
  readonly portraitImageReady: (portrait: TribunalPortraitViewModel) => boolean;
  readonly textWidth: (text: string, font: string) => number;
};

type NamePlate = {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly color: string;
  readonly dotColor: string;
  readonly isFocused: boolean;
};

type Painter = PaintRecorder<TribunalPortraitViewModel>;
type Projector = (point: Point3D) => ScreenPoint & { readonly scale: number };

function plateDotColor(node: CourtroomNode, color: string): string {
  if (node.status === 'done') return DONE_COLOR;
  if (node.status === 'running') return color;
  if (node.status === 'timeout' || node.status === 'failed') return WARNING_COLOR;
  return IDLE_DOT_COLOR;
}

/** One frame of the 3D courtroom as paint commands (legacy `tribunalCanvasRenderer.js` `renderFrame`). */
export class CourtroomFramePresenter implements Presenter<
  CourtroomFrameRequest,
  CourtroomFrameViewModel
> {
  constructor(
    private readonly translator: Translator,
    private readonly avatars: CourtroomAvatarPresenter,
    private readonly portraits: TribunalPortraitPresenter,
  ) {}

  present(request: CourtroomFrameRequest): CourtroomFrameViewModel {
    const { viewport, reducedMotion } = request;
    const elapsedMilliseconds = reducedMotion ? 0 : request.elapsedMilliseconds;
    const painter: Painter = new PaintRecorder();
    painter.clearRect(viewport.width, viewport.height);
    this.paintBackdrop(painter, viewport);
    const layout = layoutCourtroom(
      request.roles,
      request.camera,
      viewport,
      elapsedMilliseconds / 1000,
      reducedMotion,
    );
    const project: Projector = (point) => projectPoint(point, layout.camera, viewport);
    const nodeByRole = new Map(layout.nodes.map((node) => [node.role, node]));
    this.paintFloor(painter, project);
    this.paintTopology(painter, project, nodeByRole, request.activeArcs);
    if (!reducedMotion) {
      this.paintPackets(painter, project, nodeByRole, request.activeArcs, elapsedMilliseconds);
    }
    const plates = layout.nodes.map((node) => {
      const snapshot = request.roles.find((entry) => entry.role === node.role) ?? null;
      const look = this.lookOf(node, snapshot, request);
      painter.commands.push(
        ...this.avatars.present({
          node,
          look,
          camera: layout.camera,
          viewport,
          elapsedMilliseconds,
          reducedMotion,
          portrait: snapshot ? this.readyPortrait(snapshot, request) : null,
        }),
      );
      return this.namePlate(node, look, snapshot);
    });
    painter.font(PLATE_FONT);
    for (const plate of plates) this.paintNamePlate(painter, plate, viewport, request);
    return { commands: painter.commands, hitAreas: layout.nodes };
  }

  private lookOf(
    node: CourtroomNode,
    snapshot: TribunalRoleSnapshot | null,
    request: CourtroomFrameRequest,
  ): AvatarLook {
    const isSpeaker = node.role === request.activeSpeakerRole;
    const isSelected = node.role === request.selectedRole;
    const isWarning = node.status === 'timeout' || node.status === 'failed';
    return {
      color: isWarning || !snapshot ? WARNING_COLOR : snapshot.persona.accentColor,
      isSpeaker,
      isSelected,
      isFocused: isSpeaker || isSelected,
      isHighlighted: isSelected || node.role === request.hoveredRole,
      isActive: isSpeaker || node.status === 'running',
    };
  }

  private readyPortrait(
    snapshot: TribunalRoleSnapshot,
    request: CourtroomFrameRequest,
  ): TribunalPortraitViewModel | null {
    const portrait = this.portraits.present({
      preset: snapshot.persona.portraitPreset,
      accentColor: snapshot.persona.accentColor,
      size: CANVAS_PORTRAIT_SIZE,
    });
    return request.portraitImageReady(portrait) ? portrait : null;
  }

  private namePlate(
    node: CourtroomNode,
    look: AvatarLook,
    snapshot: TribunalRoleSnapshot | null,
  ): NamePlate {
    const persona = snapshot?.persona ?? null;
    const badge = this.translator.language() === 'en' ? persona?.badgeEn : persona?.badgeFr;
    const name = persona?.displayName ?? node.role;
    return {
      text: badge ? `${name} · ${badge}` : name,
      x: node.labelX,
      y: node.labelY,
      color: look.color,
      dotColor: plateDotColor(node, look.color),
      isFocused: look.isFocused,
    };
  }

  private paintBackdrop(painter: Painter, viewport: Viewport): void {
    const { width, height } = viewport;
    painter.fillStyle({
      kind: 'radialGradient',
      x0: width * 0.5,
      y0: height * 0.44,
      radius0: 30,
      x1: width * 0.5,
      y1: height * 0.5,
      radius1: Math.max(width, height) * 0.72,
      stops: [
        { offset: 0, color: '#161c2e' },
        { offset: 0.58, color: '#0d1019' },
        { offset: 1, color: '#080a0f' },
      ],
    });
    painter.fillRect(width, height);
  }

  private paintFloor(painter: Painter, project: Projector): void {
    painter.save();
    painter.strokeStyle('rgba(148, 163, 184, 0.065)');
    painter.lineWidth(1);
    for (let column = -5; column <= 5; column += 1) {
      painter.segment(
        project({ x: column * 1.15, y: FLOOR_Y, z: -3.6 }),
        project({ x: column * 1.15, y: FLOOR_Y, z: 3.8 }),
      );
    }
    for (let row = -3; row <= 3; row += 1) {
      painter.segment(
        project({ x: -5.6, y: FLOOR_Y, z: row * 1.15 }),
        project({ x: 5.6, y: FLOOR_Y, z: row * 1.15 }),
      );
    }
    this.paintFloorRing(painter, project, 1.35, FLOOR_Y, 'rgba(244, 169, 61, 0.28)');
    this.paintFloorRing(painter, project, 4.55, FLOOR_Y, 'rgba(56, 189, 248, 0.14)');
    this.paintFloorRing(painter, project, 3.15, 1.32, 'rgba(192, 132, 252, 0.12)');
    painter.restore();
  }

  private paintFloorRing(
    painter: Painter,
    project: Projector,
    radius: number,
    level: number,
    color: string,
  ): void {
    painter.beginPath();
    painter.strokeStyle(color);
    painter.lineWidth(1.2);
    const points: ScreenPoint[] = [];
    for (let step = 0; step <= FLOOR_RING_SEGMENTS; step += 1) {
      const angle = (step / FLOOR_RING_SEGMENTS) * FULL_TURN;
      points.push(project({ x: Math.cos(angle) * radius, y: level, z: Math.sin(angle) * radius }));
    }
    painter.polyline(points);
    painter.stroke();
  }

  private traceArc(painter: Painter, project: Projector, from: Point3D, to: Point3D): void {
    painter.beginPath();
    const points: ScreenPoint[] = [];
    for (let step = 0; step <= ARC_SEGMENTS; step += 1) {
      points.push(project(arcPoint(from, to, step / ARC_SEGMENTS)));
    }
    painter.polyline(points);
  }

  private paintTopology(
    painter: Painter,
    project: Projector,
    nodeByRole: ReadonlyMap<TribunalRole, CourtroomNode>,
    activeArcs: readonly MessageArc[],
  ): void {
    for (const [fromRole, toRole] of COURTROOM_LINKS) {
      const fromNode = nodeByRole.get(fromRole);
      const toNode = nodeByRole.get(toRole);
      if (!fromNode || !toNode) continue;
      painter.save();
      this.traceArc(painter, project, fromNode.worldPosition, toNode.worldPosition);
      painter.strokeStyle('rgba(148, 163, 184, 0.17)');
      painter.lineWidth(1.05);
      painter.lineDash([4, 6]);
      painter.stroke();
      painter.restore();
    }
    for (const arc of activeArcs) {
      const fromNode = nodeByRole.get(arc.from);
      const toNode = nodeByRole.get(arc.to);
      if (!fromNode || !toNode) continue;
      painter.save();
      this.traceArc(painter, project, fromNode.worldPosition, toNode.worldPosition);
      painter.strokeStyle(arc.color);
      painter.lineWidth(2.4);
      painter.shadowColor(arc.color);
      painter.shadowBlur(14);
      painter.stroke();
      painter.restore();
    }
  }

  private paintPackets(
    painter: Painter,
    project: Projector,
    nodeByRole: ReadonlyMap<TribunalRole, CourtroomNode>,
    activeArcs: readonly MessageArc[],
    elapsedMilliseconds: number,
  ): void {
    const elapsedSeconds = elapsedMilliseconds / 1000;
    for (const arc of activeArcs) {
      const fromNode = nodeByRole.get(arc.from);
      const toNode = nodeByRole.get(arc.to);
      if (!fromNode || !toNode) continue;
      for (let packet = 0; packet < 3; packet += 1) {
        const head = ((elapsedSeconds * 0.9 + packet * 0.37) % 1.12) - 0.06;
        if (head < 0 || head > 1) continue;
        for (let trail = 0; trail < 4; trail += 1) {
          const progress = Math.max(0, head - trail * 0.032);
          const point = project(arcPoint(fromNode.worldPosition, toNode.worldPosition, progress));
          painter.save();
          painter.beginPath();
          painter.fillStyle(arc.color);
          painter.globalAlpha(Math.max(0.18, 1 - trail * 0.24));
          painter.shadowColor(arc.color);
          painter.shadowBlur(trail === 0 ? 16 : 6);
          painter.circle(point, Math.max(2.2, (5.8 - trail) * (point.scale / 95)));
          painter.fill();
          painter.restore();
        }
      }
    }
  }

  private paintNamePlate(
    painter: Painter,
    plate: NamePlate,
    viewport: Viewport,
    request: CourtroomFrameRequest,
  ): void {
    const width = request.textWidth(plate.text, PLATE_FONT) + 28;
    const height = 25;
    const x = Math.max(10, Math.min(viewport.width - width - 10, plate.x - width / 2));
    const y = Math.max(10, Math.min(viewport.height - height - 28, plate.y));
    painter.save();
    painter.fillStyle(plate.isFocused ? 'rgba(18, 22, 34, 0.96)' : 'rgba(11, 14, 22, 0.88)');
    painter.strokeStyle(plate.isFocused ? plate.color : 'rgba(148, 163, 184, 0.28)');
    painter.lineWidth(plate.isFocused ? 1.6 : 1);
    painter.beginPath();
    painter.roundRect(x, y, width, height, 999);
    painter.fill();
    painter.stroke();
    painter.beginPath();
    painter.fillStyle(plate.dotColor);
    painter.circle({ x: x + 11, y: y + height / 2 }, 3.6);
    painter.fill();
    painter.fillStyle(plate.isFocused ? '#ffffff' : '#e2e8f0');
    painter.fillText(plate.text, x + 20, y + 16.5);
    painter.restore();
  }
}
