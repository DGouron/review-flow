import { describe, expect, it } from 'vitest';

import { sparkOffsets } from '@/dashboard/modules/microInteractions.js';

describe('sparkOffsets', () => {
  it('spreads one offset per spark around the full circle', () => {
    const offsets = sparkOffsets(4, () => 0.5);

    expect(offsets).toHaveLength(4);
    expect(offsets[0].x).toBeCloseTo(31);
    expect(offsets[0].y).toBeCloseTo(0);
    expect(offsets[1].x).toBeCloseTo(0);
    expect(offsets[1].y).toBeCloseTo(31);
    expect(offsets[2].x).toBeCloseTo(-31);
    expect(offsets[3].y).toBeCloseTo(-31);
  });

  it('keeps every spark between 20px and 42px from the origin', () => {
    const lowest = sparkOffsets(6, () => 0).map(({ x, y }) => Math.hypot(x, y));
    const highest = sparkOffsets(6, () => 0.9999).map(({ x, y }) => Math.hypot(x, y));

    lowest.forEach((distance) => expect(distance).toBeCloseTo(20));
    highest.forEach((distance) => expect(distance).toBeLessThan(42));
  });

  it('returns no offset when no spark is requested', () => {
    expect(sparkOffsets(0, () => 0.5)).toEqual([]);
  });
});
