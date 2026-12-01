/**
 * Dashboard module — Pure 3D Tribunal courtroom geometry, projection & hit-testing (SPEC-242).
 * Zero DOM access; deterministic math for the 3-tier airy amphitheater.
 */

export const AMPHITHEATER_POSITIONS = {
  greffe: { x: 0, y: 0.28, z: 0.1 },
  'lot:bugs': { x: -4.15, y: -1.0, z: 1.35 },
  'lot:architecture': { x: -1.48, y: -1.08, z: 2.35 },
  'lot:lisibilite': { x: 1.48, y: -1.08, z: 2.35 },
  'lot:tests': { x: 4.15, y: -1.0, z: 1.35 },
  contradiction: { x: -2.45, y: 1.38, z: -1.75 },
  arbitre: { x: 2.45, y: 1.48, z: -1.75 },
};

export const STATUS_RING_SPEED = {
  idle: 0.2,
  running: 1.45,
  done: 0.35,
  timeout: 0.65,
  failed: 0.5,
};

export function createDefaultCamera() {
  return {
    yaw: 0.04,
    pitch: 0.24,
    zoom: 1.0,
    autoOrbit: false,
  };
}

export function orbitCamera(camera, deltaX, deltaY) {
  return {
    ...camera,
    yaw: camera.yaw + deltaX * 0.006,
    pitch: Math.max(-0.35, Math.min(0.85, camera.pitch + deltaY * 0.005)),
  };
}

export function zoomCamera(camera, deltaY) {
  const nextZoom = Math.max(0.65, Math.min(1.65, camera.zoom - deltaY * 0.001));
  return { ...camera, zoom: Math.round(nextZoom * 1000) / 1000 };
}

export function projectPoint3D(point, camera, viewport) {
  const cosY = Math.cos(camera.yaw);
  const sinY = Math.sin(camera.yaw);
  const cosP = Math.cos(camera.pitch);
  const sinP = Math.sin(camera.pitch);

  const rx = point.x * cosY - point.z * sinY;
  const rz0 = point.x * sinY + point.z * cosY;
  const ry = point.y * cosP - rz0 * sinP;
  const rz = point.y * sinP + rz0 * cosP;

  const cameraDistance = 10.6;
  const depth = Math.max(2.2, cameraDistance - rz);
  const focal = Math.min(viewport.width * 0.88, viewport.height * 1.45) * camera.zoom;
  const scale = focal / depth;

  return {
    x: viewport.width / 2 + rx * scale,
    y: viewport.height * 0.49 - ry * scale,
    depth,
    scale,
  };
}

export function resolveNameplateCollisions(nodes, fontScale = 1) {
  const plateHeight = Math.round(28 * fontScale);
  const placed = [];
  return nodes.map((node) => {
    let labelY = node.screenY + node.radius + Math.round(14 * fontScale);
    const halfWidth = Math.round(58 * fontScale);
    for (let guard = 0; guard < 6; guard += 1) {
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

export function layoutCourtroomScene(roles, camera, viewport, elapsedSec = 0, options = {}) {
  const reducedMotion = options.reducedMotion === true;
  const fontScale = Number(options.fontScale) || 1;
  const activeCamera =
    camera.autoOrbit && !reducedMotion
      ? { ...camera, yaw: camera.yaw + elapsedSec * 0.12 }
      : camera;

  const rawNodes = roles.map((roleEntry, index) => {
    const base = AMPHITHEATER_POSITIONS[roleEntry.role] ?? { x: 0, y: 0, z: 0 };
    const bob = reducedMotion
      ? 0
      : Math.sin(elapsedSec * 1.6 + index * 0.9) * (roleEntry.status === 'running' ? 0.08 : 0.03);
    const projected = projectPoint3D(
      { x: base.x, y: base.y + bob, z: base.z },
      activeCamera,
      viewport,
    );
    const radius = Math.max(24, Math.min(44, projected.scale * 0.36));
    const ringSpeed = reducedMotion ? 0 : (STATUS_RING_SPEED[roleEntry.status] ?? 0.25);

    return {
      role: roleEntry.role,
      displayName: roleEntry.persona.displayName,
      accentColor: roleEntry.persona.accentColor,
      portraitPreset: roleEntry.persona.portraitPreset,
      status: roleEntry.status,
      screenX: projected.x,
      screenY: projected.y,
      depth: projected.depth,
      radius,
      ringAngle: elapsedSec * ringSpeed,
      worldPos: { x: base.x, y: base.y + bob, z: base.z },
    };
  });

  const sortedByDepth = [...rawNodes].sort((left, right) => right.depth - left.depth);
  const nodes = resolveNameplateCollisions(sortedByDepth, fontScale);
  return { camera: activeCamera, nodes };
}

export function computeArcPoint(fromNode, toNode, progress) {
  const t = Math.max(0, Math.min(1, progress));
  const midX = (fromNode.screenX + toNode.screenX) / 2;
  const midY = Math.min(fromNode.screenY, toNode.screenY) - 65;
  const inv = 1 - t;
  return {
    x: inv * inv * fromNode.screenX + 2 * inv * t * midX + t * t * toNode.screenX,
    y: inv * inv * fromNode.screenY + 2 * inv * t * midY + t * t * toNode.screenY,
  };
}

export function pickAvatarAtPoint(nodes, x, y) {
  const frontToBack = [...nodes].sort((left, right) => left.depth - right.depth);
  for (const node of frontToBack) {
    const dx = x - node.screenX;
    const dy = y - node.screenY;
    const hitRadius = node.radius + 10;
    if (dx * dx + dy * dy <= hitRadius * hitRadius) {
      return node.role;
    }
  }
  return null;
}
