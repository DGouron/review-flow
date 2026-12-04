import { describe, expect, it } from 'vitest';

import { TribunalPortraitPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/tribunalPortrait.presenter.js';

describe('Tribunal portrait', () => {
  const presenter = new TribunalPortraitPresenter();

  it('strokes the bust of the role in its accent, with ids unique per role and size', () => {
    expect(presenter.present({ preset: 'lot:bugs', accentColor: ' #f87171 ', size: 52 })).toEqual({
      body: 'lot:bugs',
      color: '#f87171',
      size: 52,
      gradientId: 'g-lot-bugs-52',
      clipId: 'cp-lot-bugs-52',
    });
  });

  it('falls back to the role default color when the accent is not a hex color', () => {
    expect(presenter.present({ preset: 'arbitre', accentColor: 'red', size: 36 }).color).toBe(
      '#fde68a',
    );
    expect(presenter.present({ preset: 'visitor', accentColor: 'red', size: 36 }).color).toBe(
      '#f4a93d',
    );
  });

  it('draws the clerk bust for an unknown preset', () => {
    expect(presenter.present({ preset: 'visitor', accentColor: '#fff', size: 64 })).toMatchObject({
      body: 'greffe',
      gradientId: 'g-visitor-64',
    });
  });
});
