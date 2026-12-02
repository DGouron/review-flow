import { describe, it, expect } from 'vitest';

import { ProjectStatsBuilder, ReviewStatsBuilder } from '@/tests/builders/projectStats.builder.js';

import { InMemoryStatsGateway } from '../../../stubs/stats.stub.js';

describe('StatsGateway', () => {
  describe('loadProjectStats', () => {
    it('should return null when no stats exist', () => {
      const gateway = new InMemoryStatsGateway();

      const result = gateway.loadProjectStats('/some/project');

      expect(result).toBeNull();
    });

    it('should return saved stats', () => {
      const gateway = new InMemoryStatsGateway();
      const stats = new ProjectStatsBuilder().withTotalReviews(5).build();

      gateway.saveProjectStats('/my/project', stats);
      const result = gateway.loadProjectStats('/my/project');

      expect(result).toBeDefined();
      expect(result?.totalReviews).toBe(5);
    });
  });

  describe('saveProjectStats', () => {
    it('should update lastUpdated on save', () => {
      const gateway = new InMemoryStatsGateway();
      const stats = new ProjectStatsBuilder().withLastUpdated('2020-01-01T00:00:00Z').build();

      gateway.saveProjectStats('/my/project', stats);
      const result = gateway.loadProjectStats('/my/project');

      expect(result?.lastUpdated).not.toBe('2020-01-01T00:00:00Z');
    });

    it('should preserve reviews array', () => {
      const gateway = new InMemoryStatsGateway();
      const reviews = [
        new ReviewStatsBuilder().withMrNumber(1).build(),
        new ReviewStatsBuilder().withMrNumber(2).build(),
      ];
      const stats = new ProjectStatsBuilder().withAggregatedReviews(reviews).build();

      gateway.saveProjectStats('/my/project', stats);
      const result = gateway.loadProjectStats('/my/project');

      expect(result?.reviews).toHaveLength(2);
    });
  });

  describe('statsFileExists', () => {
    it('should return false when no stats exist', () => {
      const gateway = new InMemoryStatsGateway();

      expect(gateway.statsFileExists('/unknown/project')).toBe(false);
    });

    it('should return true when stats exist', () => {
      const gateway = new InMemoryStatsGateway();
      gateway.saveProjectStats('/my/project', new ProjectStatsBuilder().build());

      expect(gateway.statsFileExists('/my/project')).toBe(true);
    });
  });
});
