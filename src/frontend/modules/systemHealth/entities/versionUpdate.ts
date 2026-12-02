export type RefusalMotive =
  | { readonly kind: 'reviews-in-progress'; readonly count: number }
  | { readonly kind: 'wrong-branch' }
  | { readonly kind: 'dirty-checkout' }
  | { readonly kind: 'missing-tool'; readonly tool: string }
  | { readonly kind: 'fetch-failed'; readonly detail: string }
  | { readonly kind: 'rebuild-failed' }
  | { readonly kind: 'latest-version-unavailable' }
  | { readonly kind: 'version-not-on-registry'; readonly version: string }
  | {
      readonly kind: 'install-not-applied';
      readonly expectedVersion: string;
      readonly installedVersion: string | null;
    }
  | { readonly kind: 'unknown' };

/** `failed.error: null` means no server explanation (unreachable server or empty error). */
export type UpdateRequestOutcome =
  | { readonly kind: 'started' }
  | { readonly kind: 'permission-denied'; readonly command: string }
  | { readonly kind: 'refused'; readonly motive: RefusalMotive }
  | { readonly kind: 'failed'; readonly error: string | null };

export type UpdatePhase = 'idle' | 'checking' | 'updating' | 'restarting';
