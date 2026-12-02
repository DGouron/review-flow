import type { Courtroom } from '@/frontend/modules/tribunal/entities/courtroom.js';
import { courtroomOf } from '@/frontend/modules/tribunal/entities/courtroom.js';
import type { HearingPhase } from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import { HEARING_PHASES } from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import type { TribunalSnapshot } from '@/frontend/modules/tribunal/entities/tribunalSession.js';
import type { HearingTextPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/hearingText.presenter.js';
import type { TribunalSidePanelPresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/tribunalSidePanel.presenter.js';
import type { TribunalStagePresenter } from '@/frontend/modules/tribunal/interface-adapters/presenters/tribunalStage.presenter.js';
import type {
  HearingOptionViewModel,
  PhaseButtonViewModel,
  PlaybackControlsViewModel,
  SingleModeBannerViewModel,
  TribunalHeaderViewModel,
  TribunalPageViewModel,
} from '@/frontend/modules/tribunal/interface-adapters/viewModels/tribunalPage.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';

export type TribunalPageRequest = {
  readonly snapshot: TribunalSnapshot;
  readonly reducedMotion: boolean;
};

function phaseStateClass(phase: HearingPhase, activePhase: HearingPhase): string {
  const phaseIndex = HEARING_PHASES.indexOf(phase);
  const activeIndex = HEARING_PHASES.indexOf(activePhase);
  if (phaseIndex === activeIndex) return ' is-active';
  return phaseIndex < activeIndex ? ' is-done' : '';
}

/** Legacy `renderTribunalViewHtml` decisions: the whole `#tribunal-section`. */
export class TribunalPagePresenter implements Presenter<
  TribunalPageRequest,
  TribunalPageViewModel
> {
  constructor(
    private readonly text: HearingTextPresenter,
    private readonly stage: TribunalStagePresenter,
    private readonly sidePanel: TribunalSidePanelPresenter,
  ) {}

  present(request: TribunalPageRequest): TribunalPageViewModel {
    const { snapshot } = request;
    const header = this.header(snapshot);
    const banner = this.banner(snapshot);
    const hearing = snapshot.hearing;
    if (!hearing) {
      return {
        kind: 'empty',
        header,
        banner,
        emptyText: this.text.translate('tribunal.header.noHearings'),
      };
    }
    const courtroom = courtroomOf(hearing, snapshot.playback);
    return {
      kind: 'hearing',
      header,
      banner,
      phases: this.phases(courtroom),
      playback: this.playback(courtroom),
      stage: this.stage.present({
        snapshot,
        hearing,
        courtroom,
        reducedMotion: request.reducedMotion,
      }),
      sidePanel: this.sidePanel.present({ snapshot, hearing, courtroom }),
      canvasScene:
        snapshot.mode === '3d'
          ? {
              roles: hearing.roles,
              activeArcs: courtroom.activeArcs,
              selectedRole: snapshot.selectedRole,
              activeSpeakerRole: courtroom.activeSpeaker?.role ?? null,
              autoOrbit: snapshot.autoOrbit,
            }
          : null,
    };
  }

  private header(snapshot: TribunalSnapshot): TribunalHeaderViewModel {
    const { text } = this;
    const { hearing } = snapshot;
    const liveKey = hearing?.isLive ? 'tribunal.header.live' : 'tribunal.header.closed';
    return {
      showsLiveDot: hearing?.isLive === true,
      title: hearing
        ? `Tribunal — ${text.translate(liveKey)} — ${text.reference(hearing.platform, hearing.mergeRequestNumber)}`
        : 'Tribunal',
      subtitle: text.translate('tribunal.header.subtitle'),
      pullRequestLabel: text.translate('tribunal.header.prLabel'),
      selectorLabel: text.translate('tribunal.header.selectPr'),
      options: this.hearingOptions(snapshot),
      detail: hearing
        ? {
            mergeRequestId: `${hearing.platform}-${hearing.projectPath}-${hearing.mergeRequestNumber}`,
            label: text.translate('tribunal.header.openDetail'),
          }
        : null,
    };
  }

  private hearingOptions(snapshot: TribunalSnapshot): HearingOptionViewModel[] {
    const hearings = snapshot.overview?.hearings ?? [];
    if (hearings.length === 0) {
      return [
        { value: '', label: this.text.translate('tribunal.header.noHearings'), isSelected: false },
      ];
    }
    const selectedJobId = snapshot.hearing?.jobId ?? snapshot.overview?.defaultJobId ?? '';
    return hearings.map((item) => ({
      value: item.jobId,
      label: `${item.isLive ? '● ' : ''}${this.text.reference(item.platform, item.mergeRequestNumber)} · ${item.title}`,
      isSelected: item.jobId === selectedJobId,
    }));
  }

  private banner(snapshot: TribunalSnapshot): SingleModeBannerViewModel | null {
    if (snapshot.overview?.reviewMode !== 'single') return null;
    return {
      text: this.text.translate('tribunal.singleMode.banner'),
      settingsLabel: this.text.translate('tribunal.singleMode.settings'),
    };
  }

  private phases(courtroom: Courtroom): PhaseButtonViewModel[] {
    return HEARING_PHASES.map((phase) => ({
      phase,
      className: `tribunal-phase-btn${phaseStateClass(phase, courtroom.activePhase)}`,
      isPressed: phase === courtroom.activePhase,
      label: this.text.translate(`tribunal.phase.${phase}`),
    }));
  }

  private playback(courtroom: Courtroom): PlaybackControlsViewModel {
    const { text } = this;
    return {
      playIcon: courtroom.isPlaying ? 'pause' : 'play',
      playLabel: text.translate(
        courtroom.isPlaying ? 'tribunal.playback.pause' : 'tribunal.playback.play',
      ),
      speedLabel: `${courtroom.speed}×`,
      replayLabel: text.translate('tribunal.playback.replay'),
    };
  }
}
