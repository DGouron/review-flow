import type { NotifiedReview } from '@/frontend/modules/notifications/entities/reviewNotification.js';

export type NotifiedReviewsSnapshot = {
  readonly activeReviews: readonly NotifiedReview[];
  readonly recentReviews: readonly NotifiedReview[];
};

export interface ReviewActivityGateway {
  onSnapshot(listener: (snapshot: NotifiedReviewsSnapshot) => void): () => void;
}
