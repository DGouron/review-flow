import type { LiveStepState } from '@/frontend/modules/reviewQueue/entities/liveReview.js';

export type LiveReviewBannerViewModel = {
  readonly jobId: string;
  readonly jobType: 'review' | 'followup';
  readonly mrNumber: number;
  readonly ariaLabel: string;
  readonly isRunning: boolean;
  readonly eyebrow: string;
  readonly url: string;
  readonly number: string;
  readonly subject: string;
  readonly stepsLabel: string;
  readonly steps: readonly { readonly label: string; readonly state: LiveStepState }[];
  readonly elapsed: string;
  readonly tribunalLabel: string | null;
  readonly cancelLabel: string;
};

export type LiveReviewsViewModel = {
  readonly banners: readonly LiveReviewBannerViewModel[];
};
