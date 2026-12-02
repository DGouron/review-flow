import {
  jumpToPhase,
  replayPlayback,
  selectStatement,
  stepPlayback,
  togglePlay,
  toggleSpeed,
} from '@/frontend/modules/tribunal/entities/hearingPlayback.js';
import type {
  HearingPhase,
  TribunalRole,
} from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import type {
  SideTab,
  StageMode,
  TribunalSession,
} from '@/frontend/modules/tribunal/entities/tribunalSession.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** Every gesture of the courtroom view; `advance` is the playback timer tick. */
export type CourtroomCommand =
  | { readonly kind: 'showMode'; readonly mode: StageMode }
  | { readonly kind: 'showSideTab'; readonly sideTab: SideTab }
  | { readonly kind: 'selectRole'; readonly role: TribunalRole }
  | { readonly kind: 'jumpToPhase'; readonly phase: HearingPhase }
  | { readonly kind: 'step'; readonly delta: number }
  | { readonly kind: 'selectStatement'; readonly index: number }
  | { readonly kind: 'togglePlay' }
  | { readonly kind: 'toggleSpeed' }
  | { readonly kind: 'replay' }
  | { readonly kind: 'advance' }
  | { readonly kind: 'toggleAutoOrbit' }
  | { readonly kind: 'resetCamera' }
  | { readonly kind: 'chooseHearing'; readonly jobId: string | null };

export class SteerCourtroomUseCase implements UseCase<CourtroomCommand, void> {
  constructor(private readonly session: TribunalSession) {}

  execute(command: CourtroomCommand): void {
    const { session } = this;
    const { hearing, playback } = session;
    switch (command.kind) {
      case 'showMode':
        session.mode = command.mode;
        return;
      case 'showSideTab':
        session.sideTab = command.sideTab;
        return;
      case 'selectRole':
        session.selectedRole = command.role;
        session.sideTab = 'dossier';
        return;
      case 'jumpToPhase':
        session.playback = jumpToPhase(playback, hearing, command.phase);
        return;
      case 'step':
        session.playback = stepPlayback(playback, hearing, command.delta);
        return;
      case 'advance':
        session.playback = stepPlayback(playback, hearing, 1);
        return;
      case 'selectStatement':
        session.playback = selectStatement(playback, command.index);
        return;
      case 'togglePlay':
        session.playback = togglePlay(playback, hearing);
        return;
      case 'toggleSpeed':
        session.playback = toggleSpeed(playback);
        return;
      case 'replay':
        session.playback = replayPlayback(hearing);
        return;
      case 'toggleAutoOrbit':
        session.autoOrbit = !session.autoOrbit;
        return;
      case 'resetCamera':
        session.autoOrbit = false;
        return;
      case 'chooseHearing':
        session.targetJobId = command.jobId;
        return;
    }
  }
}
