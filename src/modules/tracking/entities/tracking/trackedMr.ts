import type { AssignmentInfo } from './assignmentInfo.js';
import type { ReviewEvent } from './reviewEvent.js';

export interface TrackedMr {
  id: string;
  mrNumber: number;
  title: string;
  url: string;
  project: string;
  platform: 'gitlab' | 'github';
  sourceBranch: string;
  targetBranch: string;

  assignment: AssignmentInfo;

  author: MergeRequestAuthor | null;

  state: 'pending-review' | 'pending-fix' | 'pending-approval' | 'approved' | 'merged' | 'closed';
  openThreads: number;
  totalThreads: number;

  createdAt: string;
  lastReviewAt: string | null;
  lastPushAt: string | null;
  approvedAt: string | null;
  mergedAt: string | null;

  reviews: ReviewEvent[];

  totalReviews: number;
  totalFollowups: number;
  totalBlocking: number;
  totalWarnings: number;
  totalSuggestions: number;
  totalDurationMs: number;

  autoFollowup: boolean;

  bypass: BypassRecord | null;

  sizeBlock: SizeBlockRecord | null;

  parkedAt: string | null;
}

export interface MergeRequestAuthor {
  username: string;
  displayName: string | null;
}

export interface BypassRecord {
  author: string;
  reason: string;
  recordedAt: string;
}

export interface SizeBlockRecord {
  countedLines: number;
  budget: number;
  message: string;
  blockedAt: string;
}

export function createTrackedMrId(
  platform: 'gitlab' | 'github',
  project: string,
  mrNumber: number,
): string {
  return `${platform}-${project}-${mrNumber}`;
}
