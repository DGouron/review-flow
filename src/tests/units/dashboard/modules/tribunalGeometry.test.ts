import { describe, expect, it } from 'vitest';

import {
  AMPHITHEATER_POSITIONS,
  computeArcPoint3D,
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
  });

  it('frames the courtroom like the mockup camera', () => {
    expect(createDefaultCamera()).toEqual({
      yaw: -0.08,
      pitch: 0.25,
      zoom: 1.04,
      autoOrbit: false,
    });
  });

  it('gives the clerk and the arbiter a larger medallion than the lots', () => {
    const snapshot = TribunalHearingFactory.createSnapshot();
    const scene = layoutCourtroomScene(snapshot.roles, createDefaultCamera(), {
      width: 1240,
      height: 500,
    });
    const radiusOf = (role: string) =>
      scene.nodes.find((node: { role: string }) => node.role === role)?.radius ?? 0;

    expect(radiusOf('greffe')).toBeGreaterThan(radiusOf('lot:architecture'));
    expect(radiusOf('greffe')).toBeLessThanOrEqual(40);
  });

  it('arcs a message above the straight line between both speakers', () => {
    const from = AMPHITHEATER_POSITIONS.greffe;
    const to = AMPHITHEATER_POSITIONS['lot:bugs'];

    const start = computeArcPoint3D(from, to, 0);
    const middle = computeArcPoint3D(from, to, 0.5);

    expect(start).toEqual(from);
    expect(middle.y).toBeGreaterThan((from.y + to.y) / 2);
  });
});
