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
import type { TribunalPageViewModel } from '@/frontend/modules/tribunal/interface-adapters/viewModels/tribunalPage.viewModel.js';
import { tribunalTranslations } from '@/frontend/modules/tribunal/tribunal.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { HearingEventBuilder } from '@/tests/builders/frontend/hearingEvent.builder.js';
import { TribunalHearingBuilder } from '@/tests/builders/frontend/tribunalHearing.builder.js';
import { TribunalOverviewBuilder } from '@/tests/builders/frontend/tribunalOverview.builder.js';

function presenterIn(language: Language): TribunalPagePresenter {
  const text = new HearingTextPresenter(new DictionaryTranslator(language, [tribunalTranslations]));
  const portraits = new TribunalPortraitPresenter();
  return new TribunalPagePresenter(
    text,
    new TribunalStagePresenter(text, portraits),
    new TribunalSidePanelPresenter(text, portraits),
  );
}

function snapshotOf(
  hearing: TribunalHearing | null,
  changes: Partial<TribunalSnapshot> = {},
): TribunalSnapshot {
  const session = new TribunalSession();
  session.overview = new TribunalOverviewBuilder().build();
  session.hearing = hearing;
  session.playback = startPlayback(hearing);
  return { ...session.snapshot(), ...changes };
}

function hearingPage(
  snapshot: TribunalSnapshot,
  language: Language = 'en',
  reducedMotion = false,
): Extract<TribunalPageViewModel, { kind: 'hearing' }> {
  const page = presenterIn(language).present({ snapshot, reducedMotion });
  if (page.kind !== 'hearing') throw new Error('a hearing page was expected');
  return page;
}

const hearing = new TribunalHearingBuilder().build();

describe('Tribunal page header and banner', () => {
  it('titles a live GitLab hearing and links its merge request detail', () => {
    const page = hearingPage(snapshotOf(hearing));

    expect(page.header).toMatchObject({
      showsLiveDot: true,
      title: 'Tribunal — Live hearing — !4918',
      detail: { mergeRequestId: 'gitlab-acme/app-4918', label: 'Open PR detail' },
    });
  });

  it('titles a closed GitHub hearing in French', () => {
    const closed = new TribunalHearingBuilder().closed().onGithub().build();

    const page = hearingPage(snapshotOf(closed), 'fr');

    expect(page.header.title).toBe('Tribunal — Audience close — #4918');
    expect(page.header.showsLiveDot).toBe(false);
    expect(page.header.pullRequestLabel).toBe('PR en audience :');
  });

  it('lists the hearings, live ones dotted, the shown one selected', () => {
    const snapshot = snapshotOf(hearing, {
      overview: new TribunalOverviewBuilder()
        .withHearing({
          jobId: 'job-2',
          mergeRequestNumber: 12,
          platform: 'github',
          title: 'docs: readme',
          isLive: false,
        })
        .build(),
    });

    expect(hearingPage(snapshot).header.options).toEqual([
      {
        value: 'gitlab:acme/app:4918',
        label: '● !4918 · feat(checkout): resilient retry',
        isSelected: true,
      },
      { value: 'job-2', label: '#12 · docs: readme', isSelected: false },
    ]);
  });

  it('says there is no hearing, in the selector and the section, without any', () => {
    const page = presenterIn('en').present({
      snapshot: snapshotOf(null, {
        overview: new TribunalOverviewBuilder().withNoHearings().build(),
      }),
      reducedMotion: false,
    });

    expect(page.kind).toBe('empty');
    expect(page.header.title).toBe('Tribunal');
    expect(page.header.detail).toBeNull();
    expect(page.header.options).toEqual([
      {
        value: '',
        label: 'No orchestrated hearing recorded on this project yet.',
        isSelected: false,
      },
    ]);
  });

  it('shows the single-session banner for a project in single mode', () => {
    const snapshot = snapshotOf(hearing, {
      overview: new TribunalOverviewBuilder().inSingleMode().build(),
    });

    expect(hearingPage(snapshot, 'fr').banner).toEqual({
      text: 'Ce projet utilise actuellement le mode mono-session. Activez le mode orchestré pour voir les 7 rôles délibérer en direct.',
      settingsLabel: 'Ouvrir les réglages projet',
    });
    expect(hearingPage(snapshotOf(hearing)).banner).toBeNull();
  });
});

describe('Tribunal page stepper and playback', () => {
  it('marks the heard phases done and the active one pressed', () => {
    const page = hearingPage(snapshotOf(hearing));

    expect(page.phases.map((phase) => [phase.className, phase.isPressed, phase.label])).toEqual([
      ['tribunal-phase-btn is-done', false, '1. Opening · Clerk'],
      ['tribunal-phase-btn is-active', true, '2. Audit · 4 Lots'],
      ['tribunal-phase-btn', false, '3. Cross-Exam'],
      ['tribunal-phase-btn', false, '4. Verdict · Arbiter'],
    ]);
  });

  it('offers to pause while playing, at the playback speed', () => {
    const snapshot = snapshotOf(hearing, {
      playback: { ...startPlayback(hearing), isPlaying: true, speed: 2 },
    });

    expect(hearingPage(snapshot, 'fr').playback).toEqual({
      playIcon: 'pause',
      playLabel: 'Pause',
      speedLabel: '2×',
      replayLabel: 'Rejouer',
    });
  });
});

describe('Tribunal stage', () => {
  it('shows the canvas, the camera actions and the 2D switch in 3D', () => {
    const page = hearingPage(snapshotOf(hearing, { autoOrbit: true }));

    expect(page.stage).toMatchObject({
      title: 'feat(checkout): resilient retry',
      reference: '!4918',
      branches: 'feat/retry → master',
      camera: { orbitLabel: 'Auto-orbit', isOrbitPressed: true, resetLabel: 'Reset camera' },
      nextMode: '2d',
      nextModeLabel: '2D Schematic',
      scene: { kind: 'canvas' },
      reducedMotionNote: null,
      agentsLabel: 'Google Gemini · 7 agents',
    });
    expect(page.canvasScene).toMatchObject({
      selectedRole: 'greffe',
      activeSpeakerRole: 'lot:bugs',
      autoOrbit: true,
    });
  });

  it('shows the role cards and no camera action in 2D', () => {
    const slow = new TribunalHearingBuilder().withRoleDuration('lot:bugs', 125_000).build();

    const page = hearingPage(snapshotOf(slow, { mode: '2d', selectedRole: 'lot:bugs' }), 'fr');

    expect(page.stage.camera).toBeNull();
    expect(page.stage.nextModeLabel).toBe('Vue 3D');
    expect(page.canvasScene).toBeNull();
    if (page.stage.scene.kind !== 'schematic') throw new Error('schematic expected');
    expect(page.stage.scene.ariaLabel).toBe('Schéma 2D');
    expect(page.stage.scene.cards[1]).toMatchObject({
      role: 'lot:bugs',
      isSelected: true,
      name: 'Sentinel',
      title: 'Lot Bugs & Sécurité',
      status: 'running',
      statusLabel: 'En cours',
      engineLine: 'Google Gemini / gemini-2.5-pro · 2m 05s',
    });
  });

  it('notes reduced motion and leaves out missing branches', () => {
    const page = hearingPage(
      snapshotOf(new TribunalHearingBuilder().withoutBranches().build()),
      'en',
      true,
    );

    expect(page.stage.branches).toBeNull();
    expect(page.stage.reducedMotionNote).toBe('Reduced motion active — 3D animation paused.');
  });

  it('voices the statement under the cursor with its recipients and hearing clock', () => {
    const snapshot = snapshotOf(hearing, {
      playback: { ...startPlayback(hearing), isPlaying: true },
    });

    expect(hearingPage(snapshot).stage.voiceDock).toMatchObject({
      kind: 'speaking',
      title: 'Now speaking',
      accent: '#f87171',
      clock: '02:05',
      speaker: 'Sentinel · Lot Bugs & Sécurité',
      recipients: '→ Dave',
      tag: 'BLOCKER',
      tagLabel: 'Blocker',
      showsSoundBars: true,
      quote: '« Payload sans garde-fou. »',
    });
  });

  it('falls back to the time of day when the statement precedes the hearing start', () => {
    const early = new TribunalHearingBuilder()
      .withEvents([new HearingEventBuilder().at('2026-11-30T11:59:00Z').to([]).build()])
      .build();

    const dock = hearingPage(snapshotOf(early)).stage.voiceDock;

    expect(dock).toMatchObject({ clock: '11:59:00', recipients: null, showsSoundBars: false });
  });

  it('waits for the bench without statement', () => {
    const silent = new TribunalHearingBuilder().withNoEvents().build();

    expect(hearingPage(snapshotOf(silent), 'fr').stage.voiceDock).toEqual({
      kind: 'idle',
      title: 'À la parole',
      idleText: "En attente de la prochaine prise de parole de l'audience…",
    });
  });
});

describe('Tribunal side panel', () => {
  it('lists the transcript newest first, the cursor statement active', () => {
    const page = hearingPage(snapshotOf(hearing), 'fr');

    expect(page.sidePanel.transcriptTab).toEqual({
      className: 'tribunal-side-tab active',
      isSelected: true,
      label: "Compte-rendu d'audience (2/2)",
    });
    if (page.sidePanel.body.kind !== 'transcript') throw new Error('transcript expected');
    const transcript = page.sidePanel.body.transcript;
    if (transcript.kind !== 'list') throw new Error('statements expected');
    expect(
      transcript.items.map((item) => [item.index, item.isActive, item.sender, item.stamp]),
    ).toEqual([
      [1, true, 'Sentinel', '02:05 · Bloquant'],
      [0, false, 'Dave', '00:10 · Dispatch'],
    ]);
    expect(transcript.items[1].recipients).toBe('→ Sentinel, Ada, Plume, Proof');
  });

  it('names an unknown speaker by its role, in the default accent, without portrait', () => {
    const stranger = new TribunalHearingBuilder()
      .withEvents([new HearingEventBuilder().from('visitor').build()])
      .build();

    const page = hearingPage(snapshotOf(stranger));
    if (page.sidePanel.body.kind !== 'transcript') throw new Error('transcript expected');
    const transcript = page.sidePanel.body.transcript;
    if (transcript.kind !== 'list') throw new Error('statements expected');

    expect(transcript.items[0]).toMatchObject({
      sender: 'visitor',
      accent: 'var(--accent)',
      portrait: null,
    });
  });

  it('says the transcript is empty without statement', () => {
    const silent = new TribunalHearingBuilder().withNoEvents().build();

    expect(hearingPage(snapshotOf(silent)).sidePanel.body).toEqual({
      kind: 'transcript',
      transcript: { kind: 'empty', text: 'No hearing statements recorded yet.' },
    });
  });

  it('shows the dossier of the selected role', () => {
    const page = hearingPage(snapshotOf(hearing, { sideTab: 'dossier', selectedRole: 'lot:bugs' }));

    expect(page.sidePanel.dossierTab).toEqual({
      className: 'tribunal-side-tab active',
      isSelected: true,
      label: 'Agent Dossier · Sentinel',
      dotColor: '#f87171',
    });
    expect(page.sidePanel.body).toMatchObject({
      kind: 'dossier',
      dossier: {
        name: 'Sentinel',
        status: 'running',
        statusLabel: 'Working',
        engine: { label: 'AI Engine', value: 'Google Gemini / gemini-2.5-pro' },
        duration: { label: 'Duration', value: '30s' },
        tokens: { label: 'Tokens · Cost', value: '5.0k · $0.02' },
        tools: { label: 'Sandbox tools', value: 'Read · Glob · Grep · SendMessage' },
        statements: [{ tagLabel: 'Blocker', text: 'Payload sans garde-fou.' }],
      },
    });
  });

  it('falls back to the first role, and formats unknown durations and small token counts', () => {
    const quiet = new TribunalHearingBuilder()
      .withRoleDuration('greffe', null)
      .withNoEvents()
      .build();
    const roles = quiet.roles.map((role) => ({
      ...role,
      totalTokens: role.role === 'greffe' ? 640 : 0,
    }));

    const page = hearingPage(
      snapshotOf({ ...quiet, roles }, { sideTab: 'dossier', selectedRole: 'nobody' }),
    );

    expect(page.sidePanel.body).toMatchObject({
      dossier: {
        name: 'Dave',
        duration: { value: '—' },
        tokens: { value: '640 · $0.02' },
        statements: [],
        noStatementsText: 'No statement filed by this role yet.',
      },
    });
  });

  it('has no dossier for a hearing without roles', () => {
    const empty = new TribunalHearingBuilder().withNoRoles().build();

    const page = hearingPage(snapshotOf(empty, { sideTab: 'dossier' }));

    expect(page.sidePanel.dossierTab).toMatchObject({ label: 'Agent Dossier', dotColor: null });
    expect(page.sidePanel.body).toEqual({ kind: 'dossier', dossier: null });
  });
});
