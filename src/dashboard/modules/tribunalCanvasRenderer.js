/**
 * Dashboard module — Thin 2D Canvas rAF renderer for the Live 3D Tribunal Courtroom (SPEC-242).
 * Draws Option 3 character bust medallions framed by counter-rotating 3D wireframe gyro rings.
 */

import {
  computeArcPoint,
  createDefaultCamera,
  layoutCourtroomScene,
  orbitCamera,
  pickAvatarAtPoint,
  zoomCamera,
} from './tribunalGeometry.js';
import { buildTribunalPortraitDataUri } from './tribunalPortraits.js';

function drawGyroRing(ctx, node, angle, tilt, radiusScale, alpha) {
  ctx.save();
  ctx.translate(node.screenX, node.screenY);
  ctx.rotate(angle);
  ctx.scale(1, tilt);
  ctx.beginPath();
  ctx.arc(0, 0, node.radius * radiusScale, 0, Math.PI * 2);
  ctx.strokeStyle = node.accentColor;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = node.status === 'running' ? 2.1 : 1.3;
  ctx.stroke();
  ctx.restore();
}

function drawAmphitheaterGrid(ctx, width, height) {
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1;
  for (let ring = 1; ring <= 4; ring += 1) {
    ctx.beginPath();
    ctx.ellipse(
      width / 2,
      height * 0.62,
      width * 0.11 * ring,
      height * 0.065 * ring,
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }
  ctx.restore();
}

export function mountTribunalCanvas(options) {
  const { canvas, onSelectRole } = options;
  const requestFrame = options.requestFrame ?? globalThis.requestAnimationFrame.bind(globalThis);
  const cancelFrame = options.cancelFrame ?? globalThis.cancelAnimationFrame.bind(globalThis);
  const now = options.now ?? (() => performance.now());
  const reducedMotion = options.reducedMotion === true;
  const ctx = canvas.getContext('2d');

  let camera = options.initialCamera ?? createDefaultCamera();
  let snapshot = options.snapshot ?? null;
  let activeArcs = options.activeArcs ?? [];
  let selectedRole = options.selectedRole ?? 'greffe';
  let activeSpeakerRole = options.activeSpeakerRole ?? null;
  let lastNodes = [];
  let frameHandle = null;
  const startTime = now();

  const portraitCache = new Map();
  function portraitImageFor(node) {
    if (typeof Image === 'undefined') return null;
    const key = `${node.portraitPreset}:${node.accentColor}`;
    if (!portraitCache.has(key)) {
      const img = new Image();
      img.src = buildTribunalPortraitDataUri(node.portraitPreset, node.accentColor, 128);
      portraitCache.set(key, img);
    }
    const image = portraitCache.get(key);
    return image?.complete ? image : null;
  }

  function renderFrame(time) {
    if (!ctx) return;
    const elapsedSec = reducedMotion ? 0 : (time - startTime) / 1000;
    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);
    drawAmphitheaterGrid(ctx, width, height);

    const roles = snapshot?.roles ?? [];
    const scene = layoutCourtroomScene(roles, camera, { width, height }, elapsedSec, {
      reducedMotion,
    });
    lastNodes = scene.nodes;
    const nodeByRole = new Map(scene.nodes.map((node) => [node.role, node]));

    for (const arc of activeArcs) {
      const fromNode = nodeByRole.get(arc.from);
      const toNode = nodeByRole.get(arc.to);
      if (!fromNode || !toNode) continue;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(fromNode.screenX, fromNode.screenY);
      ctx.quadraticCurveTo(
        (fromNode.screenX + toNode.screenX) / 2,
        Math.min(fromNode.screenY, toNode.screenY) - 65,
        toNode.screenX,
        toNode.screenY,
      );
      ctx.strokeStyle = arc.color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2;
      ctx.stroke();
      const pulse = computeArcPoint(fromNode, toNode, reducedMotion ? 0.5 : (elapsedSec * 0.8) % 1);
      ctx.beginPath();
      ctx.arc(pulse.x, pulse.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = arc.color;
      ctx.globalAlpha = 0.95;
      ctx.fill();
      ctx.restore();
    }

    for (const node of scene.nodes) {
      drawGyroRing(ctx, node, node.ringAngle, 0.52, 1.38, 0.45);
      drawGyroRing(ctx, node, -node.ringAngle * 1.3, 0.68, 1.2, 0.7);

      ctx.save();
      ctx.beginPath();
      ctx.arc(node.screenX, node.screenY, node.radius, 0, Math.PI * 2);
      ctx.fillStyle = '#0d111b';
      ctx.fill();
      ctx.strokeStyle = node.accentColor;
      ctx.lineWidth = node.role === selectedRole || node.role === activeSpeakerRole ? 3 : 1.8;
      ctx.stroke();
      const img = portraitImageFor(node);
      if (img) {
        ctx.clip();
        ctx.drawImage(
          img,
          node.screenX - node.radius,
          node.screenY - node.radius,
          node.radius * 2,
          node.radius * 2,
        );
      }
      ctx.restore();

      ctx.save();
      ctx.font = '600 12px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(node.displayName, node.labelX, node.labelY);
      ctx.restore();
    }

    if (!reducedMotion) {
      frameHandle = requestFrame(renderFrame);
    }
  }

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let moved = false;

  const onPointerDown = (event) => {
    dragging = true;
    moved = false;
    lastX = event.clientX;
    lastY = event.clientY;
  };
  const onPointerMove = (event) => {
    if (!dragging) return;
    const dx = event.clientX - lastX;
    const dy = event.clientY - lastY;
    if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
    lastX = event.clientX;
    lastY = event.clientY;
    camera = orbitCamera(camera, dx, dy);
    if (reducedMotion) renderFrame(now());
  };
  const onPointerUp = (event) => {
    if (!dragging) return;
    dragging = false;
    if (!moved && typeof onSelectRole === 'function') {
      const rect = canvas.getBoundingClientRect?.() ?? {
        left: 0,
        top: 0,
        width: canvas.width,
        height: canvas.height,
      };
      const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
      const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;
      const picked = pickAvatarAtPoint(
        lastNodes,
        (event.clientX - rect.left) * scaleX,
        (event.clientY - rect.top) * scaleY,
      );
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
