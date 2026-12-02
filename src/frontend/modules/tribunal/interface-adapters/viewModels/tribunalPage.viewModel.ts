import type { MessageArc } from '@/frontend/modules/tribunal/entities/courtroom.js';
import type {
  TribunalRole,
  TribunalRoleSnapshot,
} from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import type { TribunalPortraitViewModel } from '@/frontend/modules/tribunal/interface-adapters/viewModels/tribunalPortrait.viewModel.js';

export type HearingOptionViewModel = {
  readonly value: string;
  readonly label: string;
  readonly isSelected: boolean;
};

export type TribunalHeaderViewModel = {
  readonly showsLiveDot: boolean;
  readonly title: string;
  readonly subtitle: string;
  readonly pullRequestLabel: string;
  readonly selectorLabel: string;
  readonly options: readonly HearingOptionViewModel[];
  readonly detail: { readonly mergeRequestId: string; readonly label: string } | null;
};

export type SingleModeBannerViewModel = {
  readonly text: string;
  readonly settingsLabel: string;
};

export type PhaseButtonViewModel = {
  readonly phase: string;
  readonly className: string;
  readonly isPressed: boolean;
  readonly label: string;
};

export type PlaybackControlsViewModel = {
  readonly playIcon: 'play' | 'pause';
  readonly playLabel: string;
  readonly speedLabel: string;
  readonly replayLabel: string;
};

export type CameraActionsViewModel = {
  readonly orbitLabel: string;
  readonly isOrbitPressed: boolean;
  readonly resetLabel: string;
};

export type SchematicCardViewModel = {
  readonly role: string;
  readonly isSelected: boolean;
  readonly portrait: TribunalPortraitViewModel;
  readonly name: string;
  readonly title: string;
  readonly status: string;
  readonly statusLabel: string;
  readonly engineLine: string;
};

export type StageSceneViewModel =
  | { readonly kind: 'canvas' }
  | {
      readonly kind: 'schematic';
      readonly ariaLabel: string;
      readonly cards: readonly SchematicCardViewModel[];
    };

export type VoiceDockViewModel =
  | { readonly kind: 'idle'; readonly title: string; readonly idleText: string }
  | {
      readonly kind: 'speaking';
      readonly title: string;
      readonly accent: string;
      readonly portrait: TribunalPortraitViewModel;
      readonly clock: string;
      readonly speaker: string;
      readonly recipients: string | null;
      readonly tag: string;
      readonly tagLabel: string;
      readonly showsSoundBars: boolean;
      readonly quote: string;
      readonly previousLabel: string;
      readonly nextLabel: string;
    };

export type TribunalStageViewModel = {
  readonly title: string;
  readonly reference: string;
  readonly branches: string | null;
  readonly camera: CameraActionsViewModel | null;
  readonly nextMode: '2d' | '3d';
  readonly nextModeLabel: string;
  readonly scene: StageSceneViewModel;
  readonly hint: string;
  readonly reducedMotionNote: string | null;
  readonly agentsLabel: string;
  readonly voiceDock: VoiceDockViewModel;
};

export type TranscriptItemViewModel = {
  readonly index: number;
  readonly isActive: boolean;
  readonly accent: string;
  readonly portrait: TribunalPortraitViewModel | null;
  readonly sender: string;
  readonly recipients: string | null;
  readonly stamp: string;
  readonly quote: string;
};

export type TranscriptViewModel =
  | { readonly kind: 'empty'; readonly text: string }
  | { readonly kind: 'list'; readonly items: readonly TranscriptItemViewModel[] };

export type DossierRowViewModel = { readonly label: string; readonly value: string };

export type DossierViewModel = {
  readonly portrait: TribunalPortraitViewModel;
  readonly name: string;
  readonly tagline: string;
  readonly status: string;
  readonly statusLabel: string;
  readonly engine: DossierRowViewModel;
  readonly duration: DossierRowViewModel;
  readonly tokens: DossierRowViewModel;
  readonly tools: DossierRowViewModel;
  readonly statementsTitle: string;
  readonly statements: ReadonlyArray<{ readonly tagLabel: string; readonly text: string }>;
  readonly noStatementsText: string;
};

export type SideTabViewModel = {
  readonly className: string;
  readonly isSelected: boolean;
  readonly label: string;
};

export type TribunalSidePanelViewModel = {
  readonly transcriptTab: SideTabViewModel;
  readonly dossierTab: SideTabViewModel & { readonly dotColor: string | null };
  readonly body:
    | { readonly kind: 'transcript'; readonly transcript: TranscriptViewModel }
    | { readonly kind: 'dossier'; readonly dossier: DossierViewModel | null };
};

/** What the 3D canvas draws, for the drawing controller (absent in 2D). */
export type CourtroomSceneViewModel = {
  readonly roles: readonly TribunalRoleSnapshot[];
  readonly activeArcs: readonly MessageArc[];
  readonly selectedRole: TribunalRole;
  readonly activeSpeakerRole: TribunalRole | null;
  readonly autoOrbit: boolean;
};

export type TribunalPageViewModel =
  | {
      readonly kind: 'empty';
      readonly header: TribunalHeaderViewModel;
      readonly banner: SingleModeBannerViewModel | null;
      readonly emptyText: string;
    }
  | {
      readonly kind: 'hearing';
      readonly header: TribunalHeaderViewModel;
      readonly banner: SingleModeBannerViewModel | null;
      readonly phases: readonly PhaseButtonViewModel[];
      readonly playback: PlaybackControlsViewModel;
      readonly stage: TribunalStageViewModel;
      readonly sidePanel: TribunalSidePanelViewModel;
      readonly canvasScene: CourtroomSceneViewModel | null;
    };
