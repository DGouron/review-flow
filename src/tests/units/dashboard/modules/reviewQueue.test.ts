import { describe, expect, it } from 'vitest';

import {
  DORMANT_AFTER_DAYS,
  buildReviewQueueModel,
  lastActivityOf,
  parseConventionalTitle,
  projectSlugOf,
} from '@/dashboard/modules/reviewQueue.js';

const NOW = Date.parse('2026-11-26T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

function daysAgo(days: number): string {
  return new Date(NOW - days * DAY).toISOString();
}

function trackedMr(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'github-org/app-1',
    mrNumber: 1,
    title: 'feat(queue): sort by actor',
    url: 'https://github.com/org/app/pull/1',
    project: 'org/app',
    platform: 'github',
    assignment: { username: 'requester', assignedAt: daysAgo(3) },
    author: { username: 'carol', displayName: null },
    openThreads: 0,
    totalThreads: 2,
    totalWarnings: 0,
    totalBlocking: 0,
    totalFollowups: 1,
    createdAt: daysAgo(3),
    lastReviewAt: daysAgo(2),
    lastPushAt: null,
    approvedAt: null,
    reviews: [{ type: 'review', verdict: 'ready', grade: 'A', blocking: 0, warnings: 0 }],
    ...overrides,
  };
}

function activeJob(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'github:org/app:9',
    mrNumber: 9,
    project: 'org/app',
    mrUrl: 'https://github.com/org/app/pull/9',
    status: 'running',
    jobType: 'review',
    title: 'fix: keep the drawer closed',
    startedAt: daysAgo(0),
    ...overrides,
  };
}

function pendingReview(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  const identifier = overrides.identifier ?? 'p-1';
  const mrNumber = overrides.mrNumber ?? 40;
  const projectPath = overrides.projectPath ?? 'org/app';
  return {
    identifier,
    mrNumber,
    displayTitle: `MR !${String(mrNumber)}`,
    title: 'feat: confirm me',
    platform: 'github',
    projectPath,
    mrUrl: `https://github.com/${String(projectPath)}/pull/${String(mrNumber)}`,
    jobTypeLabel: 'Review',
    triggerSourceLabel: 'Webhook',
    createdAt: daysAgo(1),
    createdAtRelative: 'il y a 1j',
    confirmActionUrl: `/api/pending-reviews/${String(identifier)}/confirm`,
    dismissActionUrl: `/api/pending-reviews/${String(identifier)}`,
    ...overrides,
  };
}

function sizeBlock(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    mrId: 'big',
    mrNumber: 7,
    title: 'feat(catalog): import every product at once',
    url: 'https://github.com/org/app/pull/7',
    platform: 'github',
    author: { username: 'lucas.morel', displayName: 'Lucas Morel' },
    projectName: 'app',
    projectPath: '/repos/app',
    countedLines: 1500,
    budget: 1200,
    blockedAt: daysAgo(1),
    ...overrides,
  };
}

function build(input: Record<string, unknown> = {}) {
  return buildReviewQueueModel({
    pendingFix: [],
    pendingApproval: [],
    activeJobs: [],
    projectAliases: ['org/app'],
    nowMs: NOW,
    activeLane: 'approve',
    authorFilter: null,
    ...input,
  });
}

describe('lastActivityOf', () => {
  it('reads the most recent of push, review, approval and creation instead of the creation date', () => {
    const activity = lastActivityOf(
      trackedMr({ createdAt: daysAgo(40), lastReviewAt: daysAgo(10), lastPushAt: daysAgo(4) }),
    );

    expect(activity).toBe(daysAgo(4));
  });

  it('returns null when the merge request carries no date', () => {
    expect(lastActivityOf({})).toBeNull();
  });
});

describe('projectSlugOf', () => {
  it('reads the namespace and project from https and ssh remotes of any host', () => {
    expect(projectSlugOf('https://github.com/org/app.git')).toBe('org/app');
    expect(projectSlugOf('git@gitlab.com:group/sub/app.git')).toBe('group/sub/app');
    expect(projectSlugOf('https://gitlab.example.org/group/app')).toBe('group/app');
  });

  it('returns null without a remote', () => {
    expect(projectSlugOf(undefined)).toBeNull();
    expect(projectSlugOf('')).toBeNull();
  });
});

describe('parseConventionalTitle', () => {
  it('splits scope, breaking mark and subject of a conventional title', () => {
    expect(parseConventionalTitle('refactor(learning-path)!: serve learner reads')).toEqual({
      scope: 'learning-path',
      breaking: true,
      subject: 'Serve learner reads',
    });
  });

  it('keeps a free-form title untouched', () => {
    expect(parseConventionalTitle('Add the sales tool')).toEqual({
      scope: null,
      breaking: false,
      subject: 'Add the sales tool',
    });
  });
});

describe('buildReviewQueueModel', () => {
  it('puts each merge request in the lane of the actor who must act', () => {
    const model = build({
      pendingApproval: [trackedMr({ id: 'a', mrNumber: 1 })],
      pendingFix: [trackedMr({ id: 'f', mrNumber: 2, openThreads: 1 })],
      activeJobs: [activeJob()],
    });

    expect(model.lanes).toEqual([
      { key: 'approve', count: 1 },
      { key: 'fix', count: 1 },
      { key: 'pending', count: 0 },
      { key: 'oversized', count: 0 },
      { key: 'review', count: 1 },
      { key: 'dormant', count: 0 },
      { key: 'parked', count: 0 },
    ]);
  });

  it('lists review requests awaiting a semi-auto confirmation of this project in the pending lane', () => {
    const model = build({
      activeLane: 'pending',
      pendingReviews: [
        pendingReview({ identifier: 'p-1', mrNumber: 41, title: 'feat(cart): split basket' }),
        pendingReview({ identifier: 'p-2', projectPath: 'other/repo' }),
      ],
    });

    expect(model.rows).toHaveLength(1);
    expect(model.rows[0]).toMatchObject({
      id: 'pending:p-1',
      pendingId: 'p-1',
      lane: 'pending',
      mrNumber: 41,
      scope: 'cart',
      subject: 'Split basket',
      reason: { key: 'queue.reason.awaitingConfirmation', tone: 'neutral' },
    });
    expect(model.rows[0].sla).not.toBeNull();
  });

  it('shows a tracked merge request awaiting a followup confirmation only in the pending lane', () => {
    const model = build({
      activeLane: 'pending',
      pendingFix: [trackedMr({ id: 'f', mrNumber: 12, openThreads: 2, totalThreads: 3 })],
      pendingReviews: [pendingReview({ identifier: 'p-12', mrNumber: 12 })],
    });

    expect(model.lanes.find((lane) => lane.key === 'fix')?.count).toBe(0);
    expect(model.rows).toHaveLength(1);
    expect(model.rows[0]).toMatchObject({
      id: 'pending:p-12',
      author: { username: 'carol' },
      threads: { open: 2, total: 3, tone: 'warn' },
    });
  });

  it('lists merge requests over the diff budget of this project in the oversized lane, once', () => {
    const blocked = trackedMr({ id: 'big', mrNumber: 7 });
    const model = build({
      activeLane: 'oversized',
      projectPath: '/repos/app',
      pendingFix: [blocked],
      sizeBlocks: [
        sizeBlock({ mrId: 'big', mrNumber: 7, countedLines: 1840, budget: 1200 }),
        sizeBlock({ mrId: 'elsewhere', projectPath: '/repos/other' }),
      ],
    });

    expect(model.lanes.find((lane) => lane.key === 'fix')?.count).toBe(0);
    expect(model.rows).toHaveLength(1);
    expect(model.rows[0]).toMatchObject({
      id: 'big',
      lane: 'oversized',
      author: { username: 'lucas.morel', label: 'Lucas Morel' },
      reason: {
        key: 'queue.reason.sizeBlocked',
        params: { lines: 1840, budget: 1200 },
        tone: 'danger',
      },
    });
    expect(model.rows[0].sla).not.toBeNull();
  });

  it(`moves a merge request idle for more than ${DORMANT_AFTER_DAYS} days to the dormant lane`, () => {
    const model = build({
      activeLane: 'dormant',
      pendingApproval: [
        trackedMr({ id: 'old', mrNumber: 5, createdAt: daysAgo(90), lastReviewAt: daysAgo(31) }),
        trackedMr({ id: 'fresh', mrNumber: 6, lastReviewAt: daysAgo(29) }),
      ],
    });

    expect(model.rows.map((row) => row.mrNumber)).toEqual([5]);
    expect(model.rows[0]?.reason.key).toBe('queue.reason.dormantReady');
    expect(model.dormantIds).toEqual(['old']);
  });

  it('shows a merge request under review in the review lane even when it waits for a fix', () => {
    const model = build({
      activeLane: 'review',
      pendingFix: [trackedMr({ id: 'f', mrNumber: 9, openThreads: 3 })],
      activeJobs: [activeJob({ jobType: 'followup' })],
    });

    expect(model.lanes.find((lane) => lane.key === 'fix')?.count).toBe(0);
    expect(model.rows).toHaveLength(1);
    expect(model.rows[0]?.jobId).toBe('github:org/app:9');
    expect(model.rows[0]?.reason.key).toBe('queue.reason.followupRunning');
  });

  it('ignores jobs that belong to another project', () => {
    const model = build({
      activeLane: 'review',
      activeJobs: [activeJob({ project: 'org/other' })],
    });

    expect(model.rows).toEqual([]);
  });

  it('shows the pull request author, never the person who triggered the review', () => {
    const model = build({ pendingApproval: [trackedMr()] });

    expect(model.rows[0]?.author).toEqual({ username: 'carol', label: 'carol', initials: 'CA' });
  });

  it('shows no author when the platform did not send one', () => {
    const model = build({ pendingApproval: [trackedMr({ author: null })] });

    expect(model.rows[0]?.author).toBeNull();
  });

  it('measures the age of a row from its last activity', () => {
    const model = build({
      pendingApproval: [trackedMr({ createdAt: daysAgo(20), lastPushAt: daysAgo(1) })],
    });

    expect(model.rows[0]?.idleDays).toBe(1);
  });

  it('lists the oldest activity first in the approval lane', () => {
    const model = build({
      pendingApproval: [
        trackedMr({ id: 'recent', mrNumber: 1, lastReviewAt: daysAgo(1) }),
        trackedMr({ id: 'older', mrNumber: 2, lastReviewAt: daysAgo(8) }),
      ],
    });

    expect(model.rows.map((row) => row.id)).toEqual(['older', 'recent']);
  });

  it('filters rows and counts by author, and lists every author with their count', () => {
    const model = build({
      authorFilter: 'dave',
      pendingApproval: [
        trackedMr({ id: 'c1', author: { username: 'carol', displayName: null } }),
        trackedMr({ id: 'd1', author: { username: 'dave', displayName: 'Dave' } }),
      ],
    });

    expect(model.rows.map((row) => row.id)).toEqual(['d1']);
    expect(model.lanes[0]).toEqual({ key: 'approve', count: 1 });
    expect(model.authors).toEqual([
      { username: 'carol', label: 'carol', initials: 'CA', count: 1 },
      { username: 'dave', label: 'Dave', initials: 'DA', count: 1 },
    ]);
  });

  it('flags open threads in the fix lane and warnings left before approval', () => {
    const fix = build({
      activeLane: 'fix',
      pendingFix: [trackedMr({ openThreads: 2, totalThreads: 3 })],
    });
    const approve = build({ pendingApproval: [trackedMr({ totalWarnings: 1 })] });

    expect(fix.rows[0]?.reason).toEqual({
      key: 'queue.reason.openThreads',
      params: { count: 2 },
      tone: 'warn',
    });
    expect(fix.rows[0]?.threads).toEqual({ open: 2, total: 3, tone: 'warn' });
    expect(approve.rows[0]?.reason.key).toBe('queue.reason.warningsLeft');
  });

  it('carries the latest verdict and grade, never a score', () => {
    const model = build({ pendingApproval: [trackedMr()] });

    expect(model.rows[0]?.outcome).toEqual({ verdict: 'ready', grade: 'A' });
  });

  it('keeps every row, whatever the lane, so the selected one stays reachable', () => {
    const model = build({
      activeLane: 'fix',
      pendingApproval: [trackedMr({ id: 'a' })],
      pendingFix: [trackedMr({ id: 'f', mrNumber: 2 })],
    });

    expect(model.rows.map((row) => row.id)).toEqual(['f']);
    expect(model.allRows.map((row) => row.id).sort()).toEqual(['a', 'f']);
  });

  it('counts the breached rows of the active lane only, for the breach toggle of the lane', () => {
    const model = build({
      reviewSla: { targetHours: 24, warningPercent: 75 },
      pendingApproval: [
        trackedMr({ id: 'late', mrNumber: 1, createdAt: daysAgo(3), lastReviewAt: daysAgo(2) }),
        trackedMr({ id: 'fresh', mrNumber: 2, createdAt: daysAgo(0), lastReviewAt: daysAgo(0) }),
      ],
      pendingFix: [
        trackedMr({ id: 'late-fix', mrNumber: 3, createdAt: daysAgo(3), lastReviewAt: daysAgo(2) }),
      ],
    });

    expect(model.laneSlaBreachCount).toBe(1);
  });

  it('falls back to the approval lane when the requested lane is unknown', () => {
    expect(build({ activeLane: 'nope' }).activeLane).toBe('approve');
  });

  it('uses configurable dormantThresholdDays instead of hardcoded 30 days', () => {
    const model = build({
      activeLane: 'dormant',
      dormantThresholdDays: 14,
      pendingApproval: [
        trackedMr({
          id: 'idle-18',
          mrNumber: 18,
          createdAt: daysAgo(20),
          lastReviewAt: daysAgo(18),
        }),
        trackedMr({
          id: 'idle-10',
          mrNumber: 10,
          createdAt: daysAgo(15),
          lastReviewAt: daysAgo(10),
        }),
      ],
    });

    expect(model.dormantThresholdDays).toBe(14);
    expect(model.rows.map((row) => row.id)).toEqual(['idle-18']);
    expect(model.lanes.find((lane) => lane.key === 'approve')?.count).toBe(1);
    expect(model.lanes.find((lane) => lane.key === 'dormant')?.count).toBe(1);
  });

  it('routes parked MRs into the parked lane and excludes them from active lanes', () => {
    const model = build({
      activeLane: 'parked',
      pendingApproval: [
        trackedMr({
          id: 'defensive-parked',
          mrNumber: 50,
          createdAt: daysAgo(60),
          lastReviewAt: daysAgo(45),
          parkedAt: daysAgo(1),
        }),
      ],
      parked: [
        trackedMr({
          id: 'explicit-parked',
          mrNumber: 51,
          createdAt: daysAgo(60),
          lastReviewAt: daysAgo(45),
          parkedAt: daysAgo(2),
        }),
      ],
    });

    expect(model.lanes.find((lane) => lane.key === 'dormant')?.count).toBe(0);
    expect(model.lanes.find((lane) => lane.key === 'parked')?.count).toBe(2);
    expect(model.rows.map((row) => row.id).sort()).toEqual(['defensive-parked', 'explicit-parked']);
  });

  it('computes dormantConcentrations only for authors with 5 or more dormant PRs, sorted descending', () => {
    const thomasMrs = Array.from({ length: 6 }, (_, index) =>
      trackedMr({
        id: `t-${index}`,
        mrNumber: 100 + index,
        author: { username: 'thomas', displayName: 'Thomas' },
        createdAt: daysAgo(60),
        lastReviewAt: daysAgo(45),
      }),
    );
    const bobMrs = Array.from({ length: 8 }, (_, index) =>
      trackedMr({
        id: `b-${index}`,
        mrNumber: 200 + index,
        author: { username: 'bob', displayName: 'Bob' },
        createdAt: daysAgo(60),
        lastReviewAt: daysAgo(45),
      }),
    );
    const aliceMrs = Array.from({ length: 4 }, (_, index) =>
      trackedMr({
        id: `a-${index}`,
        mrNumber: 300 + index,
        author: { username: 'alice', displayName: 'Alice' },
        createdAt: daysAgo(60),
        lastReviewAt: daysAgo(45),
      }),
    );

    const model = build({
      activeLane: 'dormant',
      pendingApproval: [...thomasMrs, ...bobMrs, ...aliceMrs],
    });

    expect(model.dormantConcentrations).toHaveLength(2);
    expect(model.dormantConcentrations[0]).toMatchObject({ author: 'bob', count: 8 });
    expect(model.dormantConcentrations[1]).toMatchObject({ author: 'thomas', count: 6 });
    expect(model.dormantConcentrations[0].mrIds).toHaveLength(8);
  });
});
