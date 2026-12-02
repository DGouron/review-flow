import type {
  EmberAvatarState,
  EmberEvent,
} from '@/frontend/modules/pullRequestDetail/entities/emberConversation.js';
import {
  avatarStateOf,
  foldAnswer,
} from '@/frontend/modules/pullRequestDetail/entities/emberConversation.js';
import type { EmberGateway } from '@/frontend/modules/pullRequestDetail/entities/pullRequestDetail.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/**
 * What the conversation shows while the answer streams, in the legacy callback order
 * (`onAvatarState`, `onAnswer`, `onAnnounce`, `onRetryVisible`). An announce without text means
 * "Ember is unavailable".
 */
export type EmberProgress =
  | { readonly kind: 'avatar'; readonly state: EmberAvatarState }
  | { readonly kind: 'answer'; readonly text: string }
  | { readonly kind: 'announce'; readonly text: string | null; readonly errored: boolean }
  | { readonly kind: 'retry'; readonly visible: boolean };

export type AskEmberRequest = {
  readonly question: string;
  readonly onProgress: (progress: EmberProgress) => void;
};

/** `errored`: an error event or a missing body turned the avatar to error. */
export type EmberAnswerOutcome = { readonly errored: boolean };

/** Legacy `connectEmberStream`; rejects when the server cannot be reached (legacy never recovered). */
export class AskEmberUseCase implements UseCase<AskEmberRequest, Promise<EmberAnswerOutcome>> {
  constructor(private readonly emberGateway: EmberGateway) {}

  async execute(request: AskEmberRequest): Promise<EmberAnswerOutcome> {
    const { onProgress } = request;
    let answer = '';
    let errored = false;
    const consume = (event: EmberEvent): void => {
      answer = foldAnswer(answer, event);
      const avatarState = avatarStateOf(event);
      if (avatarState !== null) onProgress({ kind: 'avatar', state: avatarState });
      if (event.kind === 'chunk') onProgress({ kind: 'answer', text: answer });
      if (event.kind === 'error') {
        errored = true;
        onProgress({ kind: 'announce', text: event.message, errored });
      }
      onProgress({ kind: 'retry', visible: errored });
    };
    const streamed = await this.emberGateway.ask(request.question, consume);
    if (!streamed) {
      onProgress({ kind: 'avatar', state: 'error' });
      onProgress({ kind: 'announce', text: null, errored: true });
      onProgress({ kind: 'retry', visible: true });
      return { errored: true };
    }
    if (answer.length > 0) onProgress({ kind: 'announce', text: answer, errored });
    return { errored };
  }
}
