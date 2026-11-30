import { describe, expect, it } from 'vitest';

import {
  computeArcPoint,
  createDefaultCamera,
  layoutCourtroomScene,
  orbitCamera,
  pickAvatarAtPoint,
  zoomCamera,
} from '@/dashboard/modules/tribunalGeometry.js';
import { TribunalHearingFactory } from '@/tests/factories/tribunalHearing.factory.js';

describe('tribunalGeometry', () => {
  it('starts with autoOrbit disabled and supports orbit, zoom, layout, arc math, and hit-testing', () => {
    const camera = createDefaultCamera();
    expect(camera.autoOrbit).toBe(false);

    const orbited = orbitCamera(camera, 50, 20);
    expect(orbited.yaw).toBeGreaterThan(camera.yaw);

    const zoomed = zoomCamera(camera, -100);
    expect(zoomed.zoom).toBeGreaterThan(camera.zoom);

    const snapshot = TribunalHearingFactory.createSnapshot();
    const scene = layoutCourtroomScene(snapshot.roles, camera, { width: 960, height: 520 }, 1.5);
    expect(scene.nodes).toHaveLength(7);

    const greffe = scene.nodes.find((node: { role: string }) => node.role === 'greffe');
    const bugs = scene.nodes.find((node: { role: string }) => node.role === 'lot:bugs');
    expect(greffe).toBeDefined();
    expect(bugs).toBeDefined();
    if (!greffe || !bugs) throw new Error('Expected greffe and lot:bugs nodes');
    expect(pickAvatarAtPoint(scene.nodes, greffe.screenX, greffe.screenY)).toBe('greffe');
    expect(pickAvatarAtPoint(scene.nodes, 0, 0)).toBeNull();

    const mid = computeArcPoint(greffe, bugs, 0.5);
    expect(mid.y).toBeLessThan(Math.min(greffe.screenY, bugs.screenY));
  });
});
