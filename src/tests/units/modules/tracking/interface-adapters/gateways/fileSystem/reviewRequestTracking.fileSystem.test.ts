import { mkdtempSync, rmSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, it, expect, beforeEach, afterEach } from 'vitest';

import { ProjectStatsCalculator } from '@/modules/statistics-insights/interface-adapters/presenters/projectStats.calculator.js';
import { FileSystemReviewRequestTrackingGateway } from '@/modules/tracking/interface-adapters/gateways/fileSystem/reviewRequestTracking.fileSystem.js';
import { MrTrackingDataBuilder, TrackedMrBuilder } from '@/tests/builders/trackedMr.builder.js';

function trackingFilePath(projectPath: string): string {
  return join(projectPath, '.claude', 'reviews', 'mr-tracking.json');
}

function writeRaw(projectPath: string, content: string): void {
  const filePath = trackingFilePath(projectPath);
  mkdirSync(join(projectPath, '.claude', 'reviews'), { recursive: true });
  writeFileSync(filePath, content, 'utf-8');
}

describe('FileSystemReviewRequestTrackingGateway', () => {
  let projectPath: string;
  let gateway: FileSystemReviewRequestTrackingGateway;

  beforeEach(() => {
    projectPath = mkdtempSync(join(tmpdir(), 'reviewflow-tracking-fs-'));
    gateway = new FileSystemReviewRequestTrackingGateway(new ProjectStatsCalculator());
  });

  afterEach(() => {
    rmSync(projectPath, { recursive: true, force: true });
  });

  describe('loadTracking', () => {
    it('returns null when the tracking file does not exist', () => {
      expect(gateway.loadTracking(projectPath)).toBeNull();
    });

    it('returns null when the tracking file contains malformed JSON', () => {
      writeRaw(projectPath, '{ not valid json');

      expect(gateway.loadTracking(projectPath)).toBeNull();
    });

    it('resets mrs to an empty array when persisted mrs is not an array', () => {
      writeRaw(
        projectPath,
        JSON.stringify({ mrs: 'corrupted', lastUpdated: '2024-01-01T00:00:00Z', stats: null }),
      );

      const result = gateway.loadTracking(projectPath);

      expect(result).not.toBeNull();
      expect(result?.mrs).toEqual([]);
    });

    it('fills empty stats when persisted stats is missing', () => {
      writeRaw(projectPath, JSON.stringify({ mrs: [], lastUpdated: '2024-01-01T00:00:00Z' }));

      const result = gateway.loadTracking(projectPath);

      expect(result?.stats).toEqual({
        totalMrs: 0,
        totalReviews: 0,
        totalFollowups: 0,
        averageReviewsPerMr: 0,
        averageTimeToApproval: null,
        topAssigners: [],
      });
    });

    it('normalizes missing nullable fields on legacy tracked merge requests to null', () => {
      const legacyMergeRequest = new TrackedMrBuilder().withId('mr-legacy').build();
      Reflect.deleteProperty(legacyMergeRequest, 'sizeBlock');
      Reflect.deleteProperty(legacyMergeRequest, 'bypass');
      Reflect.deleteProperty(legacyMergeRequest, 'author');
      Reflect.deleteProperty(legacyMergeRequest, 'parkedAt');

      writeRaw(
        projectPath,
        JSON.stringify({
          mrs: [legacyMergeRequest],
          lastUpdated: '2024-01-01T00:00:00Z',
        }),
      );

      const result = gateway.loadTracking(projectPath);

      expect(result?.mrs[0]?.sizeBlock).toBeNull();
      expect(result?.mrs[0]?.bypass).toBeNull();
      expect(result?.mrs[0]?.author).toBeNull();
      expect(result?.mrs[0]?.parkedAt).toBeNull();
    });

    it('round-trips data written through saveTracking', () => {
      const trackedMr = new TrackedMrBuilder().withId('mr-roundtrip').build();
      const data = new MrTrackingDataBuilder().withMrs([trackedMr]).build();

      gateway.saveTracking(projectPath, data);
      const result = gateway.loadTracking(projectPath);

      expect(result).not.toBeNull();
      expect(result?.mrs).toHaveLength(1);
      expect(result?.mrs[0].id).toBe('mr-roundtrip');
    });
  });

  describe('saveTracking', () => {
    it('creates the .claude/reviews directory when it is missing', () => {
      const data = new MrTrackingDataBuilder().build();

      gateway.saveTracking(projectPath, data);

      expect(existsSync(trackingFilePath(projectPath))).toBe(true);
    });

    it('recomputes stats from the persisted MRs', () => {
      const reviewed = new TrackedMrBuilder()
        .withId('mr-1')
        .withTotalReviews(2)
        .withTotalFollowups(1)
        .build();
      const data = new MrTrackingDataBuilder().withMrs([reviewed]).build();

      gateway.saveTracking(projectPath, data);
      const result = gateway.loadTracking(projectPath);

      expect(result?.stats.totalMrs).toBe(1);
      expect(result?.stats.totalReviews).toBe(2);
      expect(result?.stats.totalFollowups).toBe(1);
    });
  });

  describe('getById', () => {
    it('returns null when no tracking file exists', () => {
      expect(gateway.getById(projectPath, 'mr-1')).toBeNull();
    });

    it('returns null when the id is not found', () => {
      gateway.create(projectPath, new TrackedMrBuilder().withId('mr-known').build());

      expect(gateway.getById(projectPath, 'mr-unknown')).toBeNull();
    });

    it('returns the matching MR', () => {
      gateway.create(projectPath, new TrackedMrBuilder().withId('mr-found').build());

      expect(gateway.getById(projectPath, 'mr-found')?.id).toBe('mr-found');
    });
  });

  describe('getByNumber', () => {
    it('returns null when no tracking file exists', () => {
      expect(gateway.getByNumber(projectPath, 42, 'gitlab')).toBeNull();
    });

    it('returns null when number matches but platform differs', () => {
      gateway.create(
        projectPath,
        new TrackedMrBuilder().withMrNumber(42).withPlatform('gitlab').build(),
      );

      expect(gateway.getByNumber(projectPath, 42, 'github')).toBeNull();
    });

    it('returns the matching MR by number and platform', () => {
      gateway.create(
        projectPath,
        new TrackedMrBuilder().withMrNumber(42).withPlatform('gitlab').build(),
      );

      expect(gateway.getByNumber(projectPath, 42, 'gitlab')?.mrNumber).toBe(42);
    });
  });

  describe('create', () => {
    it('initializes tracking data when none exists yet', () => {
      gateway.create(projectPath, new TrackedMrBuilder().withId('first').build());

      const result = gateway.loadTracking(projectPath);
      expect(result?.mrs).toHaveLength(1);
      expect(result?.stats.totalMrs).toBe(1);
    });

    it('appends to existing tracking data', () => {
      gateway.create(projectPath, new TrackedMrBuilder().withId('first').build());
      gateway.create(projectPath, new TrackedMrBuilder().withId('second').build());

      const result = gateway.loadTracking(projectPath);
      expect(result?.mrs).toHaveLength(2);
    });
  });

  describe('update', () => {
    it('does nothing when no tracking file exists', () => {
      gateway.update(projectPath, 'mr-1', { state: 'merged' });

      expect(gateway.loadTracking(projectPath)).toBeNull();
    });

    it('does nothing when the id is not found', () => {
      gateway.create(
        projectPath,
        new TrackedMrBuilder().withId('mr-known').withState('pending-review').build(),
      );

      gateway.update(projectPath, 'mr-missing', { state: 'merged' });

      expect(gateway.getById(projectPath, 'mr-known')?.state).toBe('pending-review');
    });

    it('updates the matching MR fields', () => {
      gateway.create(
        projectPath,
        new TrackedMrBuilder().withId('mr-1').withState('pending-review').build(),
      );

      gateway.update(projectPath, 'mr-1', { state: 'pending-fix' });

      expect(gateway.getById(projectPath, 'mr-1')?.state).toBe('pending-fix');
    });
  });

  describe('getByState', () => {
    it('returns empty array when no tracking file exists', () => {
      expect(gateway.getByState(projectPath, 'pending-fix')).toEqual([]);
    });

    it('returns MRs matching the state', () => {
      gateway.create(
        projectPath,
        new TrackedMrBuilder().withId('mr-1').withState('pending-fix').build(),
      );
      gateway.create(
        projectPath,
        new TrackedMrBuilder().withId('mr-2').withState('pending-review').build(),
      );

      const result = gateway.getByState(projectPath, 'pending-fix');

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('mr-1');
    });
  });

  describe('getActiveMrs', () => {
    it('returns empty array when no tracking file exists', () => {
      expect(gateway.getActiveMrs(projectPath)).toEqual([]);
    });

    it('excludes merged and closed MRs', () => {
      gateway.create(
        projectPath,
        new TrackedMrBuilder().withId('active').withState('pending-fix').build(),
      );
      gateway.create(
        projectPath,
        new TrackedMrBuilder().withId('merged').withState('merged').build(),
      );
      gateway.create(
        projectPath,
        new TrackedMrBuilder().withId('closed').withState('closed').build(),
      );

      const result = gateway.getActiveMrs(projectPath);

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('active');
    });
  });

  describe('remove', () => {
    it('returns false when no tracking file exists', () => {
      expect(gateway.remove(projectPath, 'mr-1')).toBe(false);
    });

    it('returns false when the id is not found', () => {
      gateway.create(projectPath, new TrackedMrBuilder().withId('mr-known').build());

      expect(gateway.remove(projectPath, 'mr-unknown')).toBe(false);
    });

    it('removes the matching MR and returns true', () => {
      gateway.create(projectPath, new TrackedMrBuilder().withId('mr-remove').build());

      expect(gateway.remove(projectPath, 'mr-remove')).toBe(true);
      expect(gateway.getById(projectPath, 'mr-remove')).toBeNull();
    });
  });

  describe('archive', () => {
    it('returns false for unknown id', () => {
      expect(gateway.archive(projectPath, 'mr-unknown')).toBe(false);
    });

    it('retains the matching MR as closed instead of deleting it', () => {
      gateway.create(
        projectPath,
        new TrackedMrBuilder().withId('mr-archive').withState('pending-fix').build(),
      );

      expect(gateway.archive(projectPath, 'mr-archive')).toBe(true);
      expect(gateway.getById(projectPath, 'mr-archive')?.state).toBe('closed');
    });

    it('surfaces the archived MR through getByState("closed")', () => {
      gateway.create(
        projectPath,
        new TrackedMrBuilder().withId('mr-archive').withState('pending-fix').build(),
      );

      gateway.archive(projectPath, 'mr-archive');

      expect(gateway.getByState(projectPath, 'closed').map((mr) => mr.id)).toEqual(['mr-archive']);
    });

    it('clears parkedAt when archiving a parked MR', () => {
      gateway.create(
        projectPath,
        new TrackedMrBuilder()
          .withId('mr-parked-archive')
          .withState('pending-approval')
          .withParkedAt('2026-11-01T10:00:00Z')
          .build(),
      );

      gateway.archive(projectPath, 'mr-parked-archive');

      expect(gateway.getById(projectPath, 'mr-parked-archive')?.parkedAt).toBeNull();
    });
  });

  describe('recordReviewEvent', () => {
    it('does nothing when no tracking file exists', () => {
      gateway.recordReviewEvent(projectPath, 'mr-1', {
        type: 'review',
        timestamp: '2024-01-15T12:00:00Z',
        durationMs: 1000,
        score: 8,
        blocking: 1,
        warnings: 2,
        suggestions: 3,
        threadsClosed: 0,
        threadsOpened: 3,
        diffStats: null,
      });

      expect(gateway.loadTracking(projectPath)).toBeNull();
    });

    it('does nothing when the MR id is not found', () => {
      gateway.create(projectPath, new TrackedMrBuilder().withId('mr-known').build());

      gateway.recordReviewEvent(projectPath, 'mr-missing', {
        type: 'review',
        timestamp: '2024-01-15T12:00:00Z',
        durationMs: 1000,
        score: 8,
        blocking: 1,
        warnings: 2,
        suggestions: 3,
        threadsClosed: 0,
        threadsOpened: 3,
        diffStats: null,
      });

      expect(gateway.getById(projectPath, 'mr-known')?.reviews).toHaveLength(0);
    });

    it('records a review event and increments review counters', () => {
      gateway.create(projectPath, new TrackedMrBuilder().withId('mr-1').build());

      gateway.recordReviewEvent(projectPath, 'mr-1', {
        type: 'review',
        timestamp: '2024-01-15T12:00:00Z',
        durationMs: 60000,
        score: 8,
        blocking: 1,
        warnings: 2,
        suggestions: 3,
        threadsClosed: 0,
        threadsOpened: 3,
        diffStats: null,
      });

      const result = gateway.getById(projectPath, 'mr-1');
      expect(result?.totalReviews).toBe(1);
      expect(result?.totalFollowups).toBe(0);
      expect(result?.totalBlocking).toBe(1);
      expect(result?.totalWarnings).toBe(2);
      expect(result?.totalSuggestions).toBe(3);
      expect(result?.totalDurationMs).toBe(60000);
      expect(result?.lastReviewAt).toBe('2024-01-15T12:00:00Z');
    });

    it('records a followup event and increments followup counters', () => {
      gateway.create(projectPath, new TrackedMrBuilder().withId('mr-1').build());

      gateway.recordReviewEvent(projectPath, 'mr-1', {
        type: 'followup',
        timestamp: '2024-01-16T12:00:00Z',
        durationMs: 30000,
        score: 9,
        blocking: 0,
        warnings: 1,
        suggestions: 0,
        threadsClosed: 2,
        threadsOpened: 0,
        diffStats: null,
      });

      const result = gateway.getById(projectPath, 'mr-1');
      expect(result?.totalFollowups).toBe(1);
      expect(result?.totalReviews).toBe(0);
    });
  });

  describe('recordPush', () => {
    it('returns null when no tracking file exists', () => {
      expect(gateway.recordPush(projectPath, 42, 'gitlab')).toBeNull();
    });

    it('returns null when the MR is not found', () => {
      gateway.create(
        projectPath,
        new TrackedMrBuilder().withMrNumber(42).withPlatform('gitlab').build(),
      );

      expect(gateway.recordPush(projectPath, 999, 'gitlab')).toBeNull();
    });

    it('updates lastPushAt and returns the MR', () => {
      gateway.create(
        projectPath,
        new TrackedMrBuilder().withMrNumber(42).withPlatform('gitlab').withLastPushAt(null).build(),
      );

      const result = gateway.recordPush(projectPath, 42, 'gitlab');

      expect(result).not.toBeNull();
      expect(result?.lastPushAt).not.toBeNull();
    });
  });
});
