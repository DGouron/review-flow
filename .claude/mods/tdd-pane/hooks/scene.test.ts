import { describe, expect, test } from 'claude-code/testing';

import { sceneOf } from './scene';

describe('sceneOf', () => {
  test('aims an arrow at a target while a test is RED', () => {
    const scene = sceneOf('RED', 0).join('\n');
    expect(scene).toContain('➤');
    expect(scene).toContain('◎');
  });

  test('flies the arrow closer to the target from one frame to the next', () => {
    const arrowAt = (frame: number) => sceneOf('RED', frame).join('\n').indexOf('➤');
    expect(arrowAt(2)).toBeGreaterThan(arrowAt(0));
  });

  test('grows a sprout that blooms over the frames once the test is SUPER GREEN', () => {
    expect(sceneOf('SUPER GREEN', 0).join('\n')).not.toContain('✿');
    expect(sceneOf('SUPER GREEN', 3).join('\n')).toContain('✿');
  });

  test('strikes a hammer on the anvil, sparks on every other frame, while REFINING', () => {
    expect(sceneOf('REFINING', 0).join('\n')).not.toContain('✦');
    expect(sceneOf('REFINING', 1).join('\n')).toContain('✦');
  });

  test('turns a compass needle, one point per frame, during DISCOVERY', () => {
    expect(sceneOf('DISCOVERY', 0).join('\n')).toContain('↑');
    expect(sceneOf('DISCOVERY', 2).join('\n')).toContain('→');
  });

  test('draws nothing while the cycle is IDLE', () => {
    expect(sceneOf('IDLE', 1)).toEqual([]);
  });
});
