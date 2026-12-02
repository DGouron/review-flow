import type { LoadingState } from '@/frontend/modules/dataLoading/entities/loadingState.js';
import {
  finishLoading,
  IDLE_LOADING_STATE,
  startLoading,
} from '@/frontend/modules/dataLoading/entities/loadingState.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';
import type { LoadingSource } from '@/frontend/shared/shell/activityPorts.js';

export type LoadingEvent = {
  readonly source: LoadingSource;
  readonly phase: 'start' | 'finish';
};

/** Counts the loads in flight per source (legacy `loadingState` + `hasLoadedStatusOnce`). */
export class TrackDataLoadingUseCase implements UseCase<LoadingEvent, LoadingState> {
  private state: LoadingState = IDLE_LOADING_STATE;

  current(): LoadingState {
    return this.state;
  }

  execute(event: LoadingEvent): LoadingState {
    this.state =
      event.phase === 'start'
        ? startLoading(this.state, event.source)
        : finishLoading(this.state, event.source);
    return this.state;
  }
}
