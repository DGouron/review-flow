import { afterEach, describe, expect, it } from 'vitest';

import { setLanguage, t } from '@/dashboard/modules/i18n.js';
import { buildCourtroomState, createPlaybackState } from '@/dashboard/modules/tribunalCourtroom.js';
import { renderTribunalViewHtml } from '@/dashboard/modules/tribunalView.js';
import { TribunalHearingFactory } from '@/tests/factories/tribunalHearing.factory.js';

describe('tribunalView', () => {
  afterEach(() => setLanguage('en'));

  it('renders 3D stage, below-stage voice dock, 2-tab side panel, and 2D schematic fallback', () => {
    setLanguage('fr');
    const overview = TribunalHearingFactory.createOverview();
    const hearing = TribunalHearingFactory.createSnapshot();
    const courtroom = buildCourtroomState(hearing, createPlaybackState(hearing));

    const html3d = renderTribunalViewHtml(
      {
        overview,
        hearing,
        courtroom,
        mode: '3d',
        sideTab: 'transcript',
        selectedRole: 'greffe',
        reducedMotion: false,
      },
      t,
    );
    expect(html3d).toContain('id="tribunal-canvas"');
    expect(html3d).toContain('À la parole');
    expect(html3d).toContain('Compte-rendu d&#39;audience');

    const html2d = renderTribunalViewHtml(
      {
        overview,
        hearing,
        courtroom,
        mode: '2d',
        sideTab: 'dossier',
        selectedRole: 'greffe',
        reducedMotion: true,
      },
      t,
    );
    expect(html2d).toContain('tribunal-schematic-grid');
    expect(html2d).not.toContain('id="tribunal-canvas"');
    expect(html2d).toContain('Fiche agent');
  });
});
