import { describe, expect, it } from 'vitest';

import {
  buildTribunalPortraitDataUri,
  buildTribunalPortraitSvg,
} from '@/dashboard/modules/tribunalPortraits.js';

describe('tribunalPortraits', () => {
  it('generates distinct offline SVG busts and data URIs for all 7 roles', () => {
    const roles = [
      'greffe',
      'lot:bugs',
      'lot:architecture',
      'lot:lisibilite',
      'lot:tests',
      'contradiction',
      'arbitre',
    ];
    const svgs = roles.map((role) => buildTribunalPortraitSvg(role, '#f4a93d', 80));
    expect(new Set(svgs).size).toBe(7);
    expect(buildTribunalPortraitDataUri('greffe', '#f4a93d', 128)).toMatch(
      /^data:image\/svg\+xml;charset=utf-8,/,
    );
  });
});
