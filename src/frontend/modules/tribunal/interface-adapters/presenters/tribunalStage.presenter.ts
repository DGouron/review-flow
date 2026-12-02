import type { Courtroom } from '@/frontend/modules/tribunal/entities/courtroom.js';
import type { TribunalHearing } from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import type { TribunalSnapshot } from '@/frontend/modules/tribunal/entities/tribunalSession.js';
import type { HearingTextPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/hearingText.presenter.js';
import type { TribunalPortraitPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/tribunalPortrait.presenter.js';
import type {
  StageSceneViewModel,
  TribunalStageViewModel,
  VoiceDockViewModel,
} from '@/frontend/modules/tribunal/interface-adapters/viewModels/tribunalPage.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';

export type StageRequest = {
  readonly snapshot: TribunalSnapshot;
  readonly hearing: TribunalHearing;
  readonly courtroom: Courtroom;
  readonly reducedMotion: boolean;
};

const VOICE_DOCK_PORTRAIT_SIZE = 58;
const SCHEMATIC_PORTRAIT_SIZE = 52;

/** The stage: pull request line, camera / mode actions, canvas or 2D schematic, foot, voice dock. */
export class TribunalStagePresenter implements Presenter<StageRequest, TribunalStageViewModel> {
  constructor(
    private readonly text: HearingTextPresenter,
    private readonly portraits: TribunalPortraitPresenter,
  ) {}

  present(request: StageRequest): TribunalStageViewModel {
    const { snapshot, hearing, reducedMotion } = request;
    const { text } = this;
    const is3d = snapshot.mode !== '2d';
    const nextMode = is3d ? '2d' : '3d';
    return {
      title: hearing.title,
      reference: text.reference(hearing.platform, hearing.mergeRequestNumber),
      branches: hearing.sourceBranch ? `${hearing.sourceBranch} → ${hearing.targetBranch}` : null,
      camera: is3d
        ? {
            orbitLabel: text.translate('tribunal.camera.orbit'),
            isOrbitPressed: snapshot.autoOrbit,
            resetLabel: text.translate('tribunal.camera.reset'),
          }
        : null,
      nextMode,
      nextModeLabel: text.translate(`tribunal.mode.${nextMode}`),
      scene: is3d ? { kind: 'canvas' } : this.schematic(hearing, snapshot.selectedRole),
      hint: text.translate('tribunal.camera.hint'),
      reducedMotionNote: reducedMotion ? text.translate('tribunal.reducedMotion.note') : null,
      agentsLabel: text.translate('tribunal.stage.agents', {
        provider: hearing.providerLabel,
        count: hearing.roles.length,
      }),
      voiceDock: this.voiceDock(hearing, request.courtroom),
    };
  }

  private schematic(hearing: TribunalHearing, selectedRole: string): StageSceneViewModel {
    const { text } = this;
    return {
      kind: 'schematic',
      ariaLabel: text.translate('tribunal.mode.2d'),
      cards: hearing.roles.map((entry) => ({
        role: entry.role,
        isSelected: entry.role === selectedRole,
        portrait: this.portraits.present({
          preset: entry.persona.portraitPreset,
          accentColor: entry.persona.accentColor,
          size: SCHEMATIC_PORTRAIT_SIZE,
        }),
        name: entry.persona.displayName,
        title: entry.persona.titleFr,
        status: entry.status,
        statusLabel: text.status(entry.status),
        engineLine: `${entry.providerLabel} / ${entry.modelLabel} · ${text.duration(entry.durationMilliseconds)}`,
      })),
    };
  }

  private voiceDock(hearing: TribunalHearing, courtroom: Courtroom): VoiceDockViewModel {
    const { text } = this;
    const title = text.translate('tribunal.voiceDock.title');
    const event = courtroom.activeEvent;
    const speaker = courtroom.activeSpeaker;
    if (!event || !speaker) {
      return { kind: 'idle', title, idleText: text.translate('tribunal.voiceDock.idle') };
    }
    return {
      kind: 'speaking',
      title,
      accent: speaker.persona.accentColor,
      portrait: this.portraits.present({
        preset: speaker.persona.portraitPreset,
        accentColor: speaker.persona.accentColor,
        size: VOICE_DOCK_PORTRAIT_SIZE,
      }),
      clock: text.hearingClock(event.timestamp, hearing.startedAt),
      speaker: `${speaker.persona.displayName} · ${speaker.persona.titleFr}`,
      recipients:
        event.recipients.length > 0 ? `→ ${text.roleNames(hearing, event.recipients)}` : null,
      tag: event.tag,
      tagLabel: text.tag(event.tag),
      showsSoundBars: courtroom.isPlaying,
      quote: `« ${event.text} »`,
      previousLabel: text.translate('tribunal.playback.prev'),
      nextLabel: text.translate('tribunal.playback.next'),
    };
  }
}
