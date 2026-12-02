export type ServerStatus = {
  readonly version: string;
  readonly latestVersion: string | null;
  readonly updateAvailable: boolean;
};

export type ServerStatusReading =
  | { readonly kind: 'loading' }
  | { readonly kind: 'available'; readonly status: ServerStatus }
  | { readonly kind: 'unreachable' };
