import type { MrTrackingData } from '@/modules/tracking/entities/tracking/mrTrackingData.js';
import type { TrackedMr } from '@/modules/tracking/entities/tracking/trackedMr.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class TrackedMrBuilder extends EntityBuilder<TrackedMr, TrackedMr> {
  constructor() {
    super({
      id: 'mr-1',
      mrNumber: 42,
      title: 'Fix bug',
      url: 'https://gitlab.com/project/-/merge_requests/42',
      project: 'my/project',
      platform: 'gitlab',
      sourceBranch: 'fix-bug',
      targetBranch: 'main',
      assignment: { username: 'claude', assignedAt: '2024-01-15T10:00:00Z' },
      state: 'pending-review',
      openThreads: 0,
      totalThreads: 0,
      createdAt: '2024-01-15T10:00:00Z',
      lastReviewAt: null,
      lastPushAt: null,
      approvedAt: null,
      mergedAt: null,
      reviews: [],
      totalReviews: 0,
      totalFollowups: 0,
      totalBlocking: 0,
      totalWarnings: 0,
      totalSuggestions: 0,
      totalDurationMs: 0,
      autoFollowup: true,
      author: null,
      bypass: null,
      sizeBlock: null,
      parkedAt: null,
    });
  }

  withId(id: TrackedMr['id']): this {
    this.props.id = id;
    return this;
  }

  withMrNumber(mrNumber: TrackedMr['mrNumber']): this {
    this.props.mrNumber = mrNumber;
    return this;
  }

  withTitle(title: TrackedMr['title']): this {
    this.props.title = title;
    return this;
  }

  withUrl(url: TrackedMr['url']): this {
    this.props.url = url;
    return this;
  }

  withProject(project: TrackedMr['project']): this {
    this.props.project = project;
    return this;
  }

  withPlatform(platform: TrackedMr['platform']): this {
    this.props.platform = platform;
    return this;
  }

  withSourceBranch(sourceBranch: TrackedMr['sourceBranch']): this {
    this.props.sourceBranch = sourceBranch;
    return this;
  }

  withTargetBranch(targetBranch: TrackedMr['targetBranch']): this {
    this.props.targetBranch = targetBranch;
    return this;
  }

  withAssignment(assignment: TrackedMr['assignment']): this {
    this.props.assignment = structuredClone(assignment);
    return this;
  }

  withState(state: TrackedMr['state']): this {
    this.props.state = state;
    return this;
  }

  withOpenThreads(openThreads: TrackedMr['openThreads']): this {
    this.props.openThreads = openThreads;
    return this;
  }

  withTotalThreads(totalThreads: TrackedMr['totalThreads']): this {
    this.props.totalThreads = totalThreads;
    return this;
  }

  withCreatedAt(createdAt: TrackedMr['createdAt']): this {
    this.props.createdAt = createdAt;
    return this;
  }

  withLastReviewAt(lastReviewAt: TrackedMr['lastReviewAt']): this {
    this.props.lastReviewAt = lastReviewAt;
    return this;
  }

  withLastPushAt(lastPushAt: TrackedMr['lastPushAt']): this {
    this.props.lastPushAt = lastPushAt;
    return this;
  }

  withApprovedAt(approvedAt: TrackedMr['approvedAt']): this {
    this.props.approvedAt = approvedAt;
    return this;
  }

  withMergedAt(mergedAt: TrackedMr['mergedAt']): this {
    this.props.mergedAt = mergedAt;
    return this;
  }

  withReviews(reviews: TrackedMr['reviews']): this {
    this.props.reviews = structuredClone(reviews);
    return this;
  }

  withTotalReviews(totalReviews: TrackedMr['totalReviews']): this {
    this.props.totalReviews = totalReviews;
    return this;
  }

  withTotalFollowups(totalFollowups: TrackedMr['totalFollowups']): this {
    this.props.totalFollowups = totalFollowups;
    return this;
  }

  withTotalWarnings(totalWarnings: TrackedMr['totalWarnings']): this {
    this.props.totalWarnings = totalWarnings;
    return this;
  }

  withAutoFollowup(autoFollowup: TrackedMr['autoFollowup']): this {
    this.props.autoFollowup = autoFollowup;
    return this;
  }

  withAuthor(author: TrackedMr['author']): this {
    this.props.author = structuredClone(author);
    return this;
  }

  withBypass(bypass: TrackedMr['bypass']): this {
    this.props.bypass = structuredClone(bypass);
    return this;
  }

  withSizeBlock(sizeBlock: TrackedMr['sizeBlock']): this {
    this.props.sizeBlock = structuredClone(sizeBlock);
    return this;
  }

  withParkedAt(parkedAt: TrackedMr['parkedAt']): this {
    this.props.parkedAt = parkedAt;
    return this;
  }

  build(): TrackedMr {
    return structuredClone(this.props);
  }
}

export class MrTrackingDataBuilder extends EntityBuilder<MrTrackingData, MrTrackingData> {
  constructor() {
    super({
      mrs: [],
      lastUpdated: '2024-01-15T10:00:00Z',
      stats: {
        totalMrs: 0,
        totalReviews: 0,
        totalFollowups: 0,
        averageReviewsPerMr: 0,
        averageTimeToApproval: null,
        topAssigners: [],
      },
    });
  }

  /** Sets the tracked merge requests and the matching `stats.totalMrs`. */
  withMrs(mrs: TrackedMr[]): this {
    this.props.mrs = structuredClone(mrs);
    this.props.stats.totalMrs = mrs.length;
    return this;
  }

  build(): MrTrackingData {
    return structuredClone(this.props);
  }
}
