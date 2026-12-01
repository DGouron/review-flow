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

  function twoStatementHearing() {
    return TribunalHearingFactory.createSnapshot({
      events: [
        {
          id: 'evt-1',
          timestamp: '2026-11-30T12:00:10Z',
          phase: 'opening',
          sender: 'greffe',
          recipients: ['lot:bugs', 'lot:tests'],
          tag: 'DISPATCH',
          text: 'Audience ouverte.',
        },
        {
          id: 'evt-2',
          timestamp: '2026-11-30T12:02:05Z',
          phase: 'audit',
          sender: 'lot:bugs',
          recipients: ['greffe'],
          tag: 'BLOCKER',
          text: 'Payload sans garde-fou.',
        },
      ],
    });
  }

  function renderHearing(hearing = twoStatementHearing()) {
    return renderTribunalViewHtml(
      {
        overview: TribunalHearingFactory.createOverview(),
        hearing,
        courtroom: buildCourtroomState(hearing, createPlaybackState(hearing)),
        mode: '3d',
        sideTab: 'transcript',
        selectedRole: 'greffe',
        reducedMotion: false,
      },
      t,
    );
  }

  it('titles a live hearing with its pull request and opens the pull request detail', () => {
    setLanguage('fr');
    const html = renderHearing();

    expect(html).toContain('<span class="tribunal-live-dot" aria-hidden="true"></span>');
    expect(html).toContain('Tribunal — Audience en direct — !4918');
    expect(html).toContain('data-action="open-history" data-mr-id="gitlab-acme/app-4918"');
  });

  it('marks the heard phases as done and the current one as active', () => {
    const html = renderHearing();

    expect(html).toContain(
      'class="tribunal-phase-btn is-done" data-action="tribunal-phase" data-phase="opening"',
    );
    expect(html).toContain(
      'class="tribunal-phase-btn is-active" data-action="tribunal-phase" data-phase="audit"',
    );
    expect(html).toContain(
      'class="tribunal-phase-btn" data-action="tribunal-phase" data-phase="verdict"',
    );
  });

  it('lists the transcript newest first with recipients and the hearing clock', () => {
    setLanguage('fr');
    const html = renderHearing();
    const transcript = html.slice(html.indexOf('tribunal-transcript-list'));

    expect(transcript.indexOf('Payload sans garde-fou.')).toBeLessThan(
      transcript.indexOf('Audience ouverte.'),
    );
    expect(transcript).toContain('→ Sentinel, Proof');
    expect(transcript).toContain('02:05');
    expect(html).toContain('Compte-rendu d&#39;audience (2/2)');
  });
});
