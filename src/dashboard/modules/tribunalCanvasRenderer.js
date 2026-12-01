/**
 * Dashboard module — 2D Canvas rAF renderer for the Live 3D Tribunal Courtroom (SPEC-242).
 * Draws the amphitheater floor, the agent topology, message packets and the character
 * medallions framed by counter-rotating gyro rings, then the name plates on top.
 */

import {
  COURTROOM_LINKS,
  FLOOR_Y,
  computeArcPoint3D,
  createDefaultCamera,
  layoutCourtroomScene,
  orbitCamera,
  pickAvatarAtPoint,
  projectPoint3D,
  zoomCamera,
} from './tribunalGeometry.js';
import { buildTribunalPortraitDataUri } from './tribunalPortraits.js';

const DONE_COLOR = '#34d399';
const WARNING_COLOR = '#fbbf24';
const IDLE_DOT_COLOR = '#64748b';
const PLATE_FONT = '600 12px ui-monospace, SFMono-Regular, Menlo, monospace';
const ARC_SEGMENTS = 24;
const RING_SEGMENTS = 28;

function withAlpha(color, alphaHex) {
  return /^#[0-9a-fA-F]{6}$/.test(color) ? `${color}${alphaHex}` : color;
}

function drawBackdrop(ctx, width, height) {
  const gradient = ctx.createRadialGradient(
    width * 0.5,
    height * 0.44,
    30,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.72,
  );
  gradient.addColorStop(0, '#161c2e');
  gradient.addColorStop(0.58, '#0d1019');
  gradient.addColorStop(1, '#080a0f');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

function strokeSegment(ctx, from, to) {
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
}

function strokeFloorRing(ctx, project, radius, level, color) {
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  for (let step = 0; step <= 56; step += 1) {
    const angle = (step / 56) * Math.PI * 2;
    const point = project({ x: Math.cos(angle) * radius, y: level, z: Math.sin(angle) * radius });
    if (step === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  }
  ctx.stroke();
}

function drawFloor(ctx, project) {
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.065)';
  ctx.lineWidth = 1;
  for (let column = -5; column <= 5; column += 1) {
    strokeSegment(
      ctx,
      project({ x: column * 1.15, y: FLOOR_Y, z: -3.6 }),
      project({ x: column * 1.15, y: FLOOR_Y, z: 3.8 }),
    );
  }
  for (let row = -3; row <= 3; row += 1) {
    strokeSegment(
      ctx,
      project({ x: -5.6, y: FLOOR_Y, z: row * 1.15 }),
      project({ x: 5.6, y: FLOOR_Y, z: row * 1.15 }),
    );
  }
  strokeFloorRing(ctx, project, 1.35, FLOOR_Y, 'rgba(244, 169, 61, 0.28)');
  strokeFloorRing(ctx, project, 4.55, FLOOR_Y, 'rgba(56, 189, 248, 0.14)');
  strokeFloorRing(ctx, project, 3.15, 1.32, 'rgba(192, 132, 252, 0.12)');
  ctx.restore();
}

function traceArc(ctx, project, fromPos, toPos) {
  ctx.beginPath();
  for (let step = 0; step <= ARC_SEGMENTS; step += 1) {
    const point = project(computeArcPoint3D(fromPos, toPos, step / ARC_SEGMENTS));
    if (step === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  }
}

function drawTopology(ctx, project, nodeByRole, activeArcs) {
  for (const [fromRole, toRole] of COURTROOM_LINKS) {
    const fromNode = nodeByRole.get(fromRole);
    const toNode = nodeByRole.get(toRole);
    if (!fromNode || !toNode) continue;
    ctx.save();
    traceArc(ctx, project, fromNode.worldPos, toNode.worldPos);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.17)';
    ctx.lineWidth = 1.05;
    ctx.setLineDash([4, 6]);
    ctx.stroke();
    ctx.restore();
  }
  for (const arc of activeArcs) {
    const fromNode = nodeByRole.get(arc.from);
    const toNode = nodeByRole.get(arc.to);
    if (!fromNode || !toNode) continue;
    ctx.save();
    traceArc(ctx, project, fromNode.worldPos, toNode.worldPos);
    ctx.strokeStyle = arc.color;
    ctx.lineWidth = 2.4;
    ctx.shadowColor = arc.color;
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.restore();
  }
}

function drawPackets(ctx, project, nodeByRole, activeArcs, elapsedSec) {
  for (const arc of activeArcs) {
    const fromNode = nodeByRole.get(arc.from);
    const toNode = nodeByRole.get(arc.to);
    if (!fromNode || !toNode) continue;
    for (let packet = 0; packet < 3; packet += 1) {
      const head = ((elapsedSec * 0.9 + packet * 0.37) % 1.12) - 0.06;
      if (head < 0 || head > 1) continue;
      for (let trail = 0; trail < 4; trail += 1) {
        const point = project(
          computeArcPoint3D(fromNode.worldPos, toNode.worldPos, Math.max(0, head - trail * 0.032)),
        );
        ctx.save();
        ctx.beginPath();
        ctx.fillStyle = arc.color;
        ctx.globalAlpha = Math.max(0.18, 1 - trail * 0.24);
        ctx.shadowColor = arc.color;
        ctx.shadowBlur = trail === 0 ? 16 : 6;
        ctx.arc(
          point.x,
          point.y,
          Math.max(2.2, (5.8 - trail) * (point.scale / 95)),
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.restore();
      }
    }
  }
}

function drawGyroRing(ctx, project, center, ring) {
  const cosY = Math.cos(ring.rotation);
  const sinY = Math.sin(ring.rotation);
  const cosX = Math.cos(ring.tiltX);
  const sinX = Math.sin(ring.tiltX);
  const cosZ = Math.cos(ring.tiltZ);
  const sinZ = Math.sin(ring.tiltZ);
  ctx.save();
  ctx.strokeStyle = ring.color;
  ctx.globalAlpha = ring.alpha;
  ctx.lineWidth = ring.lineWidth;
  ctx.shadowColor = ring.color;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  for (let step = 0; step <= RING_SEGMENTS; step += 1) {
    const angle = (step / RING_SEGMENTS) * Math.PI * 2;
    const localX = Math.cos(angle) * ring.radius;
    const localY = Math.sin(angle) * ring.radius;
    const rolledX = localX * cosZ - localY * sinZ;
    const rolledY = localX * sinZ + localY * cosZ;
    const tiltedY = rolledY * cosX;
    const tiltedZ = rolledY * sinX;
    const point = project({
      x: center.x + rolledX * cosY - tiltedZ * sinY,
      y: center.y + tiltedY,
      z: center.z + rolledX * sinY + tiltedZ * cosY,
    });
    if (step === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawPedestal(ctx, project, node, look, elapsedMs) {
  const base = project({ x: node.worldPos.x, y: FLOOR_Y, z: node.worldPos.z });
  const beam = ctx.createLinearGradient(node.screenX, node.screenY + node.radius, base.x, base.y);
  beam.addColorStop(0, withAlpha(look.color, '55'));
  beam.addColorStop(1, withAlpha(look.color, '05'));
  ctx.save();
  ctx.strokeStyle = beam;
  ctx.lineWidth = look.isFocused ? 2 : 1;
  strokeSegment(ctx, { x: node.screenX, y: node.screenY + node.radius }, base);
  const pedestalRadius = Math.max(14, base.scale * 0.42);
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, pedestalRadius, pedestalRadius * 0.34, 0, 0, Math.PI * 2);
  ctx.strokeStyle = look.isFocused ? look.color : withAlpha(look.color, '44');
  ctx.lineWidth = look.isFocused ? 1.8 : 1;
  ctx.stroke();
  if (look.isActive && !look.reducedMotion) {
    const pulse = (elapsedMs % 1900) / 1900;
    const spread = 1 + pulse * 0.95;
    ctx.beginPath();
    ctx.ellipse(
      base.x,
      base.y,
      pedestalRadius * spread,
      pedestalRadius * 0.34 * spread,
      0,
      0,
      Math.PI * 2,
    );
    ctx.strokeStyle = look.color;
    ctx.globalAlpha = (1 - pulse) * 0.6;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

function drawRings(ctx, project, node, look, elapsedMs) {
  const spin = look.isSpeaker ? 0.0022 : node.status === 'running' ? 0.0014 : 0.00055;
  const rotation = look.reducedMotion ? 0.4 : elapsedMs * spin + node.worldPos.x;
  const radius = (node.isPresiding ? 0.66 : 0.58) * (look.isHighlighted ? 1.08 : 1);
  const strong = look.isSpeaker || look.isSelected;
  drawGyroRing(ctx, project, node.worldPos, {
    radius,
    rotation,
    tiltX: 0.58,
    tiltZ: 0.25,
    color: look.color,
    alpha: strong ? 0.9 : 0.42,
    lineWidth: strong ? 1.9 : 1.15,
  });
  drawGyroRing(ctx, project, node.worldPos, {
    radius: radius * 0.88,
    rotation: -rotation * 0.78,
    tiltX: -0.52,
    tiltZ: -0.35,
    color: look.color,
    alpha: strong ? 0.65 : 0.24,
    lineWidth: 1.1,
  });
}

function drawMedallion(ctx, node, look, image) {
  const radius = node.radius * (look.isHighlighted ? 1.08 : 1);
  ctx.save();
  if (look.isFocused) {
    ctx.shadowColor = look.color;
    ctx.shadowBlur = look.isSpeaker ? 24 : 14;
  }
  if (image) {
    ctx.globalAlpha = node.status === 'idle' && !look.isFocused ? 0.62 : 1;
    ctx.drawImage(image, node.screenX - radius, node.screenY - radius, radius * 2, radius * 2);
  } else {
    ctx.beginPath();
    ctx.fillStyle = '#0f1320';
    ctx.strokeStyle = look.color;
    ctx.lineWidth = 2;
    ctx.arc(node.screenX, node.screenY, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  return radius;
}

function drawVoiceEqualizer(ctx, node, radius, color, elapsedMs) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.lineWidth = 2.2;
  for (let bar = 0; bar < 12; bar += 1) {
    const angle = (bar / 12) * Math.PI * 2 + elapsedMs * 0.0012;
    const amplitude = 4 + Math.abs(Math.sin(elapsedMs * 0.011 + bar * 1.3)) * 8;
    strokeSegment(
      ctx,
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
  ctx.restore();
}

function drawDoneTick(ctx, node, radius) {
  const x = node.screenX + radius * 0.72;
  const y = node.screenY - radius * 0.72;
  ctx.save();
  ctx.beginPath();
  ctx.fillStyle = '#0b0e17';
  ctx.strokeStyle = DONE_COLOR;
  ctx.lineWidth = 1.8;
  ctx.arc(x, y, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.lineWidth = 2;
  ctx.moveTo(x - 3.5, y);
  ctx.lineTo(x - 1, y + 2.8);
  ctx.lineTo(x + 4, y - 2.8);
  ctx.stroke();
  ctx.restore();
}

function plateDotColor(node, color) {
  if (node.status === 'done') return DONE_COLOR;
  if (node.status === 'running') return color;
  if (node.status === 'timeout' || node.status === 'failed') return WARNING_COLOR;
  return IDLE_DOT_COLOR;
}

function drawNamePlate(ctx, plate, viewport) {
  const width = ctx.measureText(plate.text).width + 28;
  const height = 25;
  const x = Math.max(10, Math.min(viewport.width - width - 10, plate.x - width / 2));
  const y = Math.max(10, Math.min(viewport.height - height - 28, plate.y));
  ctx.save();
  ctx.fillStyle = plate.isFocused ? 'rgba(18, 22, 34, 0.96)' : 'rgba(11, 14, 22, 0.88)';
  ctx.strokeStyle = plate.isFocused ? plate.color : 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = plate.isFocused ? 1.6 : 1;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 999);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.fillStyle = plate.dotColor;
  ctx.arc(x + 11, y + height / 2, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = plate.isFocused ? '#ffffff' : '#e2e8f0';
  ctx.fillText(plate.text, x + 20, y + 16.5);
  ctx.restore();
}

function badgeOf(persona, language) {
  const badge = language === 'en' ? persona?.badgeEn : persona?.badgeFr;
  return typeof badge === 'string' ? badge : '';
}

export function mountTribunalCanvas(options) {
  const { canvas, onSelectRole } = options;
  const requestFrame = options.requestFrame ?? globalThis.requestAnimationFrame.bind(globalThis);
  const cancelFrame = options.cancelFrame ?? globalThis.cancelAnimationFrame.bind(globalThis);
  const now = options.now ?? (() => performance.now());
  const reducedMotion = options.reducedMotion === true;
  const language = options.language === 'en' ? 'en' : 'fr';
  const ctx = canvas.getContext('2d');

  let camera = options.initialCamera ?? createDefaultCamera();
  let snapshot = options.snapshot ?? null;
  let activeArcs = options.activeArcs ?? [];
  let selectedRole = options.selectedRole ?? 'greffe';
  let activeSpeakerRole = options.activeSpeakerRole ?? null;
  let hoveredRole = null;
  let lastNodes = [];
  let frameHandle = null;
  const startTime = now();

  const portraitCache = new Map();
  function portraitImageFor(node) {
    if (typeof Image === 'undefined') return null;
    const key = `${node.portraitPreset}:${node.accentColor}`;
    if (!portraitCache.has(key)) {
      const image = new Image();
      image.src = buildTribunalPortraitDataUri(node.portraitPreset, node.accentColor, 128);
      portraitCache.set(key, image);
    }
    const image = portraitCache.get(key);
    return image?.complete && image.naturalWidth > 0 ? image : null;
  }

  function syncBackingStore() {
    const rect = canvas.getBoundingClientRect?.();
    const ratio = Math.min(globalThis.devicePixelRatio || 1, 2);
    const width = rect && rect.width > 0 ? Math.round(rect.width) : canvas.width;
    const height = rect && rect.height > 0 ? Math.round(rect.height) : canvas.height;
    if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
    if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    return { width, height };
  }

  function lookOf(node) {
    const isSpeaker = node.role === activeSpeakerRole;
    const isSelected = node.role === selectedRole;
    return {
      color:
        node.status === 'timeout' || node.status === 'failed' ? WARNING_COLOR : node.accentColor,
      isSpeaker,
      isSelected,
      isFocused: isSpeaker || isSelected,
      isHighlighted: isSelected || node.role === hoveredRole,
      isActive: isSpeaker || node.status === 'running',
      reducedMotion,
    };
  }

  function renderFrame(time) {
    if (!ctx) return;
    const elapsedMs = reducedMotion ? 0 : time - startTime;
    const viewport = syncBackingStore();
    ctx.clearRect(0, 0, viewport.width, viewport.height);
    drawBackdrop(ctx, viewport.width, viewport.height);

    const scene = layoutCourtroomScene(snapshot?.roles ?? [], camera, viewport, elapsedMs / 1000, {
      reducedMotion,
    });
    const project = (point) => projectPoint3D(point, scene.camera, viewport);
    lastNodes = scene.nodes;
    const nodeByRole = new Map(scene.nodes.map((node) => [node.role, node]));
    const personaByRole = new Map(
      (snapshot?.roles ?? []).map((entry) => [entry.role, entry.persona]),
    );

    drawFloor(ctx, project);
    drawTopology(ctx, project, nodeByRole, activeArcs);
    if (!reducedMotion) drawPackets(ctx, project, nodeByRole, activeArcs, elapsedMs / 1000);

    const plates = [];
    for (const node of scene.nodes) {
      const look = lookOf(node);
      drawPedestal(ctx, project, node, look, elapsedMs);
      drawRings(ctx, project, node, look, elapsedMs);
      const radius = drawMedallion(ctx, node, look, portraitImageFor(node));
      if (look.isSpeaker && !reducedMotion)
        drawVoiceEqualizer(ctx, node, radius, look.color, elapsedMs);
      if (node.status === 'done') drawDoneTick(ctx, node, radius);
      const badge = badgeOf(personaByRole.get(node.role), language);
      plates.push({
        text: badge ? `${node.displayName} · ${badge}` : node.displayName,
        x: node.labelX,
        y: node.labelY,
        color: look.color,
        dotColor: plateDotColor(node, look.color),
        isFocused: look.isFocused,
      });
    }

    ctx.font = PLATE_FONT;
    for (const plate of plates) drawNamePlate(ctx, plate, viewport);

    if (!reducedMotion) {
      frameHandle = requestFrame(renderFrame);
    }
  }

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let moved = false;

  function pointerInCanvas(event) {
    const rect = canvas.getBoundingClientRect?.() ?? { left: 0, top: 0 };
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  const onPointerDown = (event) => {
    dragging = true;
    moved = false;
    lastX = event.clientX;
    lastY = event.clientY;
  };
  const onPointerMove = (event) => {
    if (!dragging) {
      const point = pointerInCanvas(event);
      hoveredRole = pickAvatarAtPoint(lastNodes, point.x, point.y);
      if (canvas.style) canvas.style.cursor = hoveredRole ? 'pointer' : 'grab';
      return;
    }
    const deltaX = event.clientX - lastX;
    const deltaY = event.clientY - lastY;
    if (Math.abs(deltaX) + Math.abs(deltaY) > 3) moved = true;
    lastX = event.clientX;
    lastY = event.clientY;
    camera = orbitCamera(camera, deltaX, deltaY);
    if (reducedMotion) renderFrame(now());
  };
  const onPointerUp = (event) => {
    if (!dragging) return;
    dragging = false;
    if (!moved && typeof onSelectRole === 'function') {
      const point = pointerInCanvas(event);
      const picked = pickAvatarAtPoint(lastNodes, point.x, point.y);
      if (picked) onSelectRole(picked);
    }
  };
  const onWheel = (event) => {
    event.preventDefault?.();
    camera = zoomCamera(camera, event.deltaY ?? 0);
    if (reducedMotion) renderFrame(now());
  };

  canvas.addEventListener?.('pointerdown', onPointerDown);
  canvas.addEventListener?.('pointermove', onPointerMove);
  canvas.addEventListener?.('pointerup', onPointerUp);
  canvas.addEventListener?.('wheel', onWheel, { passive: false });

  if (reducedMotion) {
    renderFrame(startTime);
  } else {
    frameHandle = requestFrame(renderFrame);
  }

  return {
    update(next) {
      if ('snapshot' in next) snapshot = next.snapshot;
      if ('activeArcs' in next) activeArcs = next.activeArcs ?? [];
      if ('selectedRole' in next) selectedRole = next.selectedRole;
      if ('activeSpeakerRole' in next) activeSpeakerRole = next.activeSpeakerRole;
      if ('autoOrbit' in next) camera = { ...camera, autoOrbit: Boolean(next.autoOrbit) };
      if (reducedMotion) renderFrame(now());
    },
    resetCamera() {
      camera = createDefaultCamera();
      if (reducedMotion) renderFrame(now());
    },
    destroy() {
      if (frameHandle !== null) {
        cancelFrame(frameHandle);
        frameHandle = null;
      }
      canvas.removeEventListener?.('pointerdown', onPointerDown);
      canvas.removeEventListener?.('pointermove', onPointerMove);
      canvas.removeEventListener?.('pointerup', onPointerUp);
      canvas.removeEventListener?.('wheel', onWheel);
    },
  };
}
