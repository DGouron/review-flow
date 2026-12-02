import { describe, expect, it } from 'vitest';

import {
  AMPHITHEATER_POSITIONS,
  arcPoint,
  defaultCamera,
  layoutCourtroom,
  orbitCamera,
  pickAvatar,
  projectPoint,
  zoomCamera,
} from '@/frontend/modules/tribunal/entities/courtroomGeometry.js';
import { TribunalHearingBuilder } from '@/tests/builders/frontend/tribunalHearing.builder.js';

const VIEWPORT = { width: 960, height: 520 };
const roles = new TribunalHearingBuilder().build().roles;

describe('courtroom camera', () => {
  it('frames the courtroom like the mockup camera, auto-orbit off', () => {
    expect(defaultCamera()).toEqual({ yaw: -0.08, pitch: 0.25, zoom: 1.04, autoOrbit: false });
  });

  it('orbits by the drag and bounds the pitch', () => {
    expect(orbitCamera(defaultCamera(), 50, 20)).toEqual({
      yaw: 0.32,
      pitch: 0.37,
      zoom: 1.04,
      autoOrbit: false,
    });
    expect(orbitCamera(defaultCamera(), 0, 1000).pitch).toBe(1.05);
    expect(orbitCamera(defaultCamera(), 0, -1000).pitch).toBe(-0.12);
  });

  it('zooms in on a wheel up, rounded and bounded', () => {
    expect(zoomCamera(defaultCamera(), -100).zoom).toBe(1.12);
    expect(zoomCamera(defaultCamera(), -10_000).zoom).toBe(1.42);
    expect(zoomCamera(defaultCamera(), 10_000).zoom).toBe(0.76);
  });
});

describe('courtroom projection and layout', () => {
  it('projects the floor centre like the legacy renderer', () => {
    expect(projectPoint({ x: 0, y: -1.92, z: 0 }, defaultCamera(), VIEWPORT)).toEqual({
      x: 480,
      y: 435.14459035863115,
      depth: 6.9288305520774705,
      scale: 88.55751275603419,
    });
  });

  it('places the seven roles back to front with their name plates (legacy golden values)', () => {
    const layout = layoutCourtroom(roles, defaultCamera(), VIEWPORT, 0, true);

    expect(
      layout.nodes.map((node) => [node.role, node.screenX, node.screenY, node.radius, node.labelY]),
    ).toEqual([
      [
        'lot:architecture',
        397.0258030945834,
        377.0754337630732,
        25.13457582318193,
        416.2100095862551,
      ],
      [
        'lot:lisibilite',
        589.8244350732514,
        375.8420518241452,
        25.75455708451124,
        415.59660890865644,
      ],
      ['lot:bugs', 198.49205517928067, 367.0967750682595, 27.25053298760383, 408.3473080558633],
      ['lot:tests', 800.0034901095761, 362.36052597760926, 29.40230191906924, 405.7628278966785],
      ['greffe', 480.64778858100607, 250.40782878920118, 35.6664039472652, 300.0742327364664],
      [
        'contradiction',
        226.29679031561082,
        101.37372913462224,
        38.32055809314919,
        153.69428722777144,
      ],
      ['arbitre', 719.8419919017817, 71.01009376538877, 40, 125.01009376538877],
    ]);
  });

  it('gives the clerk and the arbiter a larger medallion than the lots', () => {
    const layout = layoutCourtroom(roles, defaultCamera(), { width: 1240, height: 500 }, 0, true);
    const radiusOf = (role: string): number =>
      layout.nodes.find((node) => node.role === role)?.radius ?? 0;

    expect(radiusOf('greffe')).toBeGreaterThan(radiusOf('lot:architecture'));
    expect(radiusOf('greffe')).toBeLessThanOrEqual(40);
  });

  it('orbits automatically with time unless motion is reduced', () => {
    const orbiting = { ...defaultCamera(), autoOrbit: true };

    expect(layoutCourtroom(roles, orbiting, VIEWPORT, 10, false).camera.yaw).toBeCloseTo(1.12);
    expect(layoutCourtroom(roles, orbiting, VIEWPORT, 10, true).camera.yaw).toBe(-0.08);
  });

  it('bobs the avatars with time, the working ones more', () => {
    const still = layoutCourtroom(roles, defaultCamera(), VIEWPORT, 0, true);
    const moving = layoutCourtroom(roles, defaultCamera(), VIEWPORT, 1, false);
    const liftOf = (role: string): number =>
      Math.abs(
        (moving.nodes.find((node) => node.role === role)?.worldPosition.y ?? 0) -
          (still.nodes.find((node) => node.role === role)?.worldPosition.y ?? 0),
      );

    expect(liftOf('lot:bugs')).toBeGreaterThan(0.03);
    expect(liftOf('arbitre')).toBeLessThanOrEqual(0.03);
  });

  it('places an unknown role at the centre', () => {
    const stranger = [{ ...roles[0], role: 'visitor' }];

    const [node] = layoutCourtroom(stranger, defaultCamera(), VIEWPORT, 0, true).nodes;

    expect(node.worldPosition).toEqual({ x: 0, y: 0, z: 0 });
  });
});

describe('message arcs and hit-testing', () => {
  it('arcs a message above the straight line between both speakers', () => {
    const from = AMPHITHEATER_POSITIONS.greffe;
    const to = AMPHITHEATER_POSITIONS['lot:bugs'];

    expect(arcPoint(from, to, 0)).toEqual(from);
    expect(arcPoint(from, to, 0.5)).toEqual({ x: -2.075, y: 0.25, z: 0.7250000000000001 });
    expect(arcPoint(from, to, 2)).toEqual(arcPoint(from, to, 1));
  });

  it('picks the front-most avatar under the point, with 10 px of slack', () => {
    const layout = layoutCourtroom(roles, defaultCamera(), VIEWPORT, 0, true);
    const greffe = layout.nodes.find((node) => node.role === 'greffe');
    if (!greffe) throw new Error('greffe is placed');

    expect(pickAvatar(layout.nodes, greffe.screenX + greffe.radius + 9, greffe.screenY)).toBe(
      'greffe',
    );
    expect(pickAvatar(layout.nodes, 0, 0)).toBeNull();
  });
});
