/** The review settings shared by every project (`/api/settings/model`, `/triggerMode`, `/reviewTimeout`). */
export type ReviewTimeout = {
  readonly minutes: number;
  readonly min: number;
  readonly max: number;
};

export type GlobalReviewSettings = {
  readonly model: string;
  readonly triggerMode: string;
  readonly reviewTimeout: ReviewTimeout;
};

/** What the dashboard assumes until the server answers (legacy `globalSettings`). */
export const DEFAULT_GLOBAL_REVIEW_SETTINGS: GlobalReviewSettings = {
  model: 'opus',
  triggerMode: 'full-auto',
  reviewTimeout: { minutes: 30, min: 5, max: 480 },
};

/** Where the page keeps the shared review settings between dialog openings. */
export interface GlobalReviewSettingsStore {
  current(): GlobalReviewSettings;
  set(settings: GlobalReviewSettings): void;
}

/** The stored timeout as the server answers it; bounds may be missing. */
export type ReviewTimeoutAnswer = {
  readonly minutes: number;
  readonly min: number | null;
  readonly max: number | null;
};
