import { describe, it, expect } from 'vitest';

import {
  versionCheckResultSchema,
  npmRegistryResponseSchema,
} from '@/modules/cli-configuration/entities/packageVersion/packageVersion.schema.js';
import {
  NpmRegistryResponseBuilder,
  VersionCheckResultBuilder,
} from '@/tests/builders/packageVersion.builder.js';

describe('packageVersion builders', () => {
  describe('VersionCheckResultBuilder', () => {
    it('should create a valid VersionCheckResult with defaults', () => {
      const result = new VersionCheckResultBuilder().build();

      expect(result.currentVersion).toBeDefined();
      expect(result.latestVersion).toBeDefined();
      expect(result.updateAvailable).toBeDefined();
      expect(result.checkedAt).toBeDefined();
      expect(versionCheckResultSchema.safeParse(result).success).toBe(true);
    });

    it('should allow overriding fields', () => {
      const result = new VersionCheckResultBuilder()
        .withCurrentVersion('3.0.0')
        .withLatestVersion(null)
        .withUpdateAvailable(false)
        .build();

      expect(result.currentVersion).toBe('3.0.0');
      expect(result.latestVersion).toBeNull();
      expect(result.updateAvailable).toBe(false);
    });
  });

  describe('NpmRegistryResponseBuilder', () => {
    it('should create a valid npm registry response with defaults', () => {
      const response = new NpmRegistryResponseBuilder().build();

      expect(response.version).toBeDefined();
      expect(npmRegistryResponseSchema.safeParse(response).success).toBe(true);
    });

    it('should allow overriding version', () => {
      const response = new NpmRegistryResponseBuilder().withVersion('5.0.0').build();

      expect(response.version).toBe('5.0.0');
    });
  });
});
