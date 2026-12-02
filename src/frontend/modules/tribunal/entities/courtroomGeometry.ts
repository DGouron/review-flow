import type {
  TribunalRole,
  TribunalRoleSnapshot,
  TribunalRoleStatus,
} from '@/frontend/modules/tribunal/entities/tribunalHearing.js';

export type Point3D = { readonly x: number; readonly y: number; readonly z: number };

export type CourtroomCamera = {
  readonly yaw: number;
  readonly pitch: number;
  readonly zoom: number;
  readonly autoOrbit: boolean;
};

export type Viewport = { readonly width: number; readonly height: number };

export type ProjectedPoint = {
  readonly x: number;
  readonly y: number;
  readonly depth: number;
  readonly scale: number;
};

/** One role placed on screen for a frame, with its name plate position. */
export type CourtroomNode = {
  readonly role: TribunalRole;
  readonly status: TribunalRoleStatus;
  readonly screenX: number;
  readonly screenY: number;
  readonly depth: number;
  readonly radius: number;
  readonly isPresiding: boolean;
  readonly worldPosition: Point3D;
  readonly labelX: number;
  readonly labelY: number;
};

export type HitArea = Pick<CourtroomNode, 'role' | 'screenX' | 'screenY' | 'depth' | 'radius'>;

export const AMPHITHEATER_POSITIONS: Readonly<Record<string, Point3D>> = {
  greffe: { x: 0, y: 0.28, z: 0.1 },
  'lot:bugs': { x: -4.15, y: -1.0, z: 1.35 },
  'lot:architecture': { x: -1.48, y: -1.08, z: 2.35 },
  'lot:lisibilite': { x: 1.48, y: -1.08, z: 2.35 },
  'lot:tests': { x: 4.15, y: -1.0, z: 1.35 },
  contradiction: { x: -2.45, y: 1.38, z: -1.75 },
  arbitre: { x: 2.45, y: 1.48, z: -1.75 },
};

export const FLOOR_Y = -1.92;

export const COURTROOM_LINKS: ReadonlyArray<readonly [TribunalRole, TribunalRole]> = [
  ['greffe', 'lot:bugs'],
  ['greffe', 'lot:architecture'],
  ['greffe', 'lot:lisibilite'],
  ['greffe', 'lot:tests'],
  ['greffe', 'contradiction'],
  ['contradiction', 'arbitre'],
  ['greffe', 'arbitre'],
];

const PRESIDING_ROLES: ReadonlySet<TribunalRole> = new Set(['greffe', 'arbitre']);
const ORIGIN: Point3D = { x: 0, y: 0, z: 0 };

export function defaultCamera(): CourtroomCamera {
  return { yaw: -0.08, pitch: 0.25, zoom: 1.04, autoOrbit: false };
}

export function orbitCamera(
  camera: CourtroomCamera,
  deltaX: number,
  deltaY: number,
): CourtroomCamera {
  return {
    ...camera,
    yaw: camera.yaw + deltaX * 0.008,
    pitch: Math.max(-0.12, Math.min(1.05, camera.pitch + deltaY * 0.006)),
  };
}

export function zoomCamera(camera: CourtroomCamera, deltaY: number): CourtroomCamera {
  const nextZoom = Math.max(0.76, Math.min(1.42, camera.zoom - deltaY * 0.0008));
  return { ...camera, zoom: Math.round(nextZoom * 1000) / 1000 };
}

export function projectPoint(
  point: Point3D,
  camera: CourtroomCamera,
  viewport: Viewport,
): ProjectedPoint {
  const cosYaw = Math.cos(camera.yaw);
  const sinYaw = Math.sin(camera.yaw);
  const cosPitch = Math.cos(camera.pitch);
  const sinPitch = Math.sin(camera.pitch);

  const rotatedX = point.x * cosYaw - point.z * sinYaw;
  const yawedZ = point.x * sinYaw + point.z * cosYaw;
  const rotatedY = point.y * cosPitch - yawedZ * sinPitch;
  const rotatedZ = point.y * sinPitch + yawedZ * cosPitch;

  const cameraDistance = 7.7 / camera.zoom;
  const depth = Math.max(2.0, cameraDistance + rotatedZ);
  const focal = Math.min(viewport.width * 0.72, viewport.height * 1.18);
  const scale = focal / depth;

  return {
    x: viewport.width / 2 + rotatedX * scale,
    y: viewport.height * 0.52 - rotatedY * scale,
    depth,
    scale,
  };
}

type PlacedNode = Omit<CourtroomNode, 'labelX' | 'labelY'>;

function placeNamePlates(nodes: readonly PlacedNode[]): CourtroomNode[] {
  const plateHeight = 28;
  const halfWidth = 58;
  const placed: Array<{ x: number; y: number }> = [];
  return nodes.map((node) => {
    let labelY = node.screenY + node.radius + 14;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const collides = placed.some(
        (box) =>
          Math.abs(box.x - node.screenX) < halfWidth * 1.9 &&
          Math.abs(box.y - labelY) < plateHeight,
      );
      if (!collides) break;
      labelY += plateHeight + 4;
    }
    placed.push({ x: node.screenX, y: labelY });
    return { ...node, labelX: node.screenX, labelY };
  });
}

export type CourtroomLayout = {
  readonly camera: CourtroomCamera;
  readonly nodes: readonly CourtroomNode[];
};

/** Places every role in the amphitheater for a frame, back to front, name plates kept apart. */
export function layoutCourtroom(
  roles: readonly TribunalRoleSnapshot[],
  camera: CourtroomCamera,
  viewport: Viewport,
  elapsedSeconds: number,
  reducedMotion: boolean,
): CourtroomLayout {
  const activeCamera =
    camera.autoOrbit && !reducedMotion
      ? { ...camera, yaw: camera.yaw + elapsedSeconds * 0.12 }
      : camera;

  const nodes = roles.map((roleEntry, index): PlacedNode => {
    const base = AMPHITHEATER_POSITIONS[roleEntry.role] ?? ORIGIN;
    const bob = reducedMotion
      ? 0
      : Math.sin(elapsedSeconds * 1.6 + index * 0.9) *
        (roleEntry.status === 'running' ? 0.08 : 0.03);
    const worldPosition = { x: base.x, y: base.y + bob, z: base.z };
    const projected = projectPoint(worldPosition, activeCamera, viewport);
    const isPresiding = PRESIDING_ROLES.has(roleEntry.role);
    return {
      role: roleEntry.role,
      status: roleEntry.status,
      screenX: projected.x,
      screenY: projected.y,
      depth: projected.depth,
      radius: Math.max(24, Math.min(40, projected.scale * (isPresiding ? 0.44 : 0.39))),
      isPresiding,
      worldPosition,
    };
  });

  const backToFront = nodes.toSorted((left, right) => right.depth - left.depth);
  return { camera: activeCamera, nodes: placeNamePlates(backToFront) };
}

/** Quadratic arc lifted above both speakers; `progress` is clamped to [0, 1]. */
export function arcPoint(from: Point3D, to: Point3D, progress: number): Point3D {
  const clamped = Math.max(0, Math.min(1, progress));
  const middle = {
    x: (from.x + to.x) / 2,
    y: Math.max(from.y, to.y) + 0.58,
    z: (from.z + to.z) / 2,
  };
  const inverse = 1 - clamped;
  const blend = (start: number, control: number, end: number): number =>
    inverse * inverse * start + 2 * inverse * clamped * control + clamped * clamped * end;
  return {
    x: blend(from.x, middle.x, to.x),
    y: blend(from.y, middle.y, to.y),
    z: blend(from.z, middle.z, to.z),
  };
}

/** The front-most avatar under the point (10 px of slack), or null. */
export function pickAvatar(areas: readonly HitArea[], x: number, y: number): TribunalRole | null {
  const frontToBack = areas.toSorted((left, right) => left.depth - right.depth);
  for (const area of frontToBack) {
    const deltaX = x - area.screenX;
    const deltaY = y - area.screenY;
    const hitRadius = area.radius + 10;
    if (deltaX * deltaX + deltaY * deltaY <= hitRadius * hitRadius) return area.role;
  }
  return null;
}
