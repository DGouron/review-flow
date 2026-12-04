/** One event of the `POST /api/ember/ask` stream (spec 189). */
export type EmberEvent =
  | { readonly kind: 'chunk'; readonly text: string }
  | { readonly kind: 'status'; readonly state: string }
  | { readonly kind: 'error'; readonly message: string | null }
  | { readonly kind: 'other' };

export type EmberAvatarState = 'idle' | 'working' | 'error';

/** Legacy `foldAnswer`: chunks append, any other event leaves the answer as it is. */
export function foldAnswer(answer: string, event: EmberEvent): string {
  return event.kind === 'chunk' ? answer + event.text : answer;
}

/** Legacy `avatarStateFromEvent`: `null` keeps the previous avatar state. */
export function avatarStateOf(event: EmberEvent): EmberAvatarState | null {
  if (event.kind === 'error') return 'error';
  if (event.kind !== 'status') return null;
  if (event.state === 'working' || event.state === 'idle') return event.state;
  return null;
}

/** Legacy `shouldSendQuestion`: a blank question is never sent. */
export function isSendableQuestion(question: string): boolean {
  return question.trim().length > 0;
}

/** What the drawer selection tells Ember about (legacy `emberSelection`). */
export type EmberSubject = {
  readonly prefix: string;
  readonly mrNumber: number;
  readonly subject: string;
};
