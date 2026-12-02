import { describe, expect, it } from 'vitest';

import { startPlayback } from '@/frontend/modules/tribunal/entities/hearingPlayback.js';
import type { TribunalHearing } from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import type { TribunalSnapshot } from '@/frontend/modules/tribunal/entities/tribunalSession.js';
import { TribunalSession } from '@/frontend/modules/tribunal/entities/tribunalSession.js';
import { HearingTextPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/hearingText.presenter.js';
import { TribunalPagePresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/tribunalPage.presenter.js';
import { TribunalPortraitPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/tribunalPortrait.presenter.js';
import { TribunalSidePanelPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/tribunalSidePanel.presenter.js';
import { TribunalStagePresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/tribunalStage.presenter.js';
import { tribunalPageView } from '@/frontend/modules/tribunal/interface-adapters/views/tribunalPage.view.js';
import { tribunalPortraitView } from '@/frontend/modules/tribunal/interface-adapters/views/tribunalPortrait.view.js';
import { tribunalTranslations } from '@/frontend/modules/tribunal/tribunal.translations.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { TribunalHearingBuilder } from '@/tests/builders/frontend/tribunalHearing.builder.js';
import { TribunalOverviewBuilder } from '@/tests/builders/frontend/tribunalOverview.builder.js';

function pageHtml(
  hearing: TribunalHearing | null,
  changes: Partial<TribunalSnapshot> = {},
  reducedMotion = false,
): string {
  const text = new HearingTextPresenter(new DictionaryTranslator('fr', [tribunalTranslations]));
  const portraits = new TribunalPortraitPresenter();
  const presenter = new TribunalPagePresenter(
    text,
    new TribunalStagePresenter(text, portraits),
    new TribunalSidePanelPresenter(text, portraits),
  );
  const session = new TribunalSession();
  session.overview = new TribunalOverviewBuilder().build();
  session.hearing = hearing;
  session.playback = startPlayback(hearing);
  const snapshot = { ...session.snapshot(), ...changes };
  return tribunalPageView(presenter.present({ snapshot, reducedMotion })).toString();
}

const hearing = new TribunalHearingBuilder().build();

describe('Tribunal page view', () => {
  it('renders the 3D stage, the voice dock and the transcript tab', () => {
    const html = pageHtml(hearing);

    expect(html).toContain(
      '<canvas id="tribunal-canvas" class="tribunal-canvas" width="960" height="520"></canvas>',
    );
    expect(html).toContain('<span class="tribunal-live-dot" aria-hidden="true"></span>');
    expect(html).toContain('style="--speaker-accent: #f87171"');
    expect(html).toContain('data-action="tribunal-toggle-orbit" aria-pressed="false"');
    expect(html).toContain('data-action="tribunal-mode" data-mode="2d"');
    expect(html).toContain('data-action="tribunal-step" data-delta="-1"');
    expect(html).toContain('<i data-lucide="play" class=""></i>Lecture');
    expect(html).toContain('Compte-rendu d&#39;audience (2/2)');
  });

  it('wires the header selector, the detail button and the phase buttons', () => {
    const html = pageHtml(hearing, {
      overview: new TribunalOverviewBuilder().inSingleMode().build(),
    });

    expect(html).toContain('data-action="tribunal-select-pr"');
    expect(html).toContain('<option value="gitlab:acme/app:4918" selected>');
    expect(html).toContain('data-action="open-history" data-mr-id="gitlab-acme/app-4918"');
    expect(html).toContain('data-action="open-settings"');
    expect(html).toContain(
      'class="tribunal-phase-btn is-active" data-action="tribunal-phase" data-phase="audit" aria-pressed="true"',
    );
  });

  it('lists the transcript newest first with clickable statements', () => {
    const html = pageHtml(hearing);
    const transcript = html.slice(html.indexOf('tribunal-transcript-list'));

    expect(transcript.indexOf('data-index="1"')).toBeLessThan(transcript.indexOf('data-index="0"'));
    expect(transcript).toContain('<li class="tribunal-transcript-item is-active"');
    expect(transcript).toContain('→ Sentinel, Ada, Plume, Proof');
  });

  it('renders the 2D schematic and the dossier without canvas', () => {
    const html = pageHtml(hearing, { mode: '2d', sideTab: 'dossier', selectedRole: 'lot:bugs' });

    expect(html).not.toContain('id="tribunal-canvas"');
    expect(html).not.toContain('tribunal-toggle-orbit');
    expect(html).toContain(
      'class="tribunal-schematic-card is-selected" data-action="tribunal-select-role" data-role="lot:bugs" aria-pressed="true"',
    );
    expect(html).toContain('<span class="tribunal-status-pill is-running">En cours</span>');
    expect(html).toContain(
      '<dt>Moteur IA</dt><dd class="mono">Google Gemini / gemini-2.5-pro</dd>',
    );
    expect(html).toContain('<span class="tribunal-role-dot" style="background: #f87171"');
    expect(html).toContain(
      '<li><span class="tribunal-tag-badge">Bloquant</span> Payload sans garde-fou.</li>',
    );
  });

  it('notes reduced motion in the stage foot', () => {
    expect(pageHtml(hearing, {}, true)).toContain(
      'Glisser pour orbiter · Molette pour zoomer · Cliquer un avatar · <span class="tribunal-muted">Mouvement réduit actif — animation 3D en pause.</span>',
    );
  });

  it('renders the idle voice dock, the empty transcript and the empty dossier', () => {
    const silent = new TribunalHearingBuilder().withNoEvents().build();
    const noRoles = new TribunalHearingBuilder().withNoRoles().build();

    expect(pageHtml(silent)).toContain('<div class="tribunal-voice-empty">');
    expect(pageHtml(silent)).toContain(
      '<p class="tribunal-muted">Aucune prise de parole enregistrée.</p>',
    );
    expect(pageHtml(noRoles, { sideTab: 'dossier' })).toContain(
      '<div class="tribunal-side-body">\n    \n  </div>',
    );
    expect(pageHtml(silent, { sideTab: 'dossier' })).toContain(
      '<p class="view-subtitle">Aucune intervention déposée par ce rôle.</p>',
    );
  });

  it('renders the empty section without hearing', () => {
    const html = pageHtml(null, {
      overview: new TribunalOverviewBuilder().withNoHearings().build(),
    });

    expect(html).toContain('<h2 class="tribunal-title">Tribunal</h2>');
    expect(html).toContain(
      '<option value="">Aucune audience orchestrée enregistrée sur ce projet.</option>',
    );
    expect(html).toContain('<div class="card team-empty">');
    expect(html).not.toContain('tribunal-workspace');
  });
});

describe('Tribunal portrait view', () => {
  it('draws each bust as an offline SVG medallion with its own ids', () => {
    for (const body of [
      'greffe',
      'contradiction',
      'lot:bugs',
      'lot:architecture',
      'lot:lisibilite',
      'lot:tests',
      'arbitre',
    ] as const) {
      const svg = tribunalPortraitView({
        body,
        color: '#38bdf8',
        size: 52,
        gradientId: 'g-role-52',
        clipId: 'cp-role-52',
      }).toString();

      expect(svg).toContain('width="52" height="52" viewBox="0 0 80 80"');
      expect(svg).toContain('fill="url(#g-role-52)"');
      expect(svg).toContain('<g clip-path="url(#cp-role-52)"><');
      expect(svg).toContain('stroke="#38bdf8"');
    }
  });
});
