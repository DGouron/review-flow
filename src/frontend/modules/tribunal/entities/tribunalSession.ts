import type { HearingPlayback } from '@/frontend/modules/tribunal/entities/hearingPlayback.js';
import { startPlayback } from '@/frontend/modules/tribunal/entities/hearingPlayback.js';
import type {
  TribunalHearing,
  TribunalOverview,
  TribunalRole,
} from '@/frontend/modules/tribunal/entities/tribunalHearing.js';

export type StageMode = '3d' | '2d';
export type SideTab = 'transcript' | 'dossier';

export const DEFAULT_SELECTED_ROLE: TribunalRole = 'greffe';

export type TribunalSnapshot = {
  readonly overview: TribunalOverview | null;
  readonly hearing: TribunalHearing | null;
  readonly playback: HearingPlayback;
  readonly mode: StageMode;
  readonly sideTab: SideTab;
  readonly selectedRole: TribunalRole;
  readonly autoOrbit: boolean;
};

/** State of the Tribunal view, owned by the composition and changed only by the use cases. */
export class TribunalSession {
  projectPath: string | null = null;
  overview: TribunalOverview | null = null;
  hearing: TribunalHearing | null = null;
  targetJobId: string | null = null;
  playback: HearingPlayback = startPlayback(null);
  mode: StageMode = '3d';
  sideTab: SideTab = 'transcript';
  selectedRole: TribunalRole = DEFAULT_SELECTED_ROLE;
  autoOrbit = false;

  snapshot(): TribunalSnapshot {
    return {
      overview: this.overview,
      hearing: this.hearing,
      playback: this.playback,
      mode: this.mode,
      sideTab: this.sideTab,
      selectedRole: this.selectedRole,
      autoOrbit: this.autoOrbit,
    };
  }

  isLive(): boolean {
    return this.overview?.hasActiveOrchestratedReview === true;
  }
}
