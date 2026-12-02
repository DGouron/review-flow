import { describe, it, expect } from 'vitest';

import { GitHubDiffMetadataFetchGateway } from '@/modules/platform-integration/interface-adapters/gateways/diffMetadataFetch.github.gateway.js';
import { GitHubPullRequestResponseBuilder } from '@/tests/builders/gitHubApiResponse.builder.js';

describe('GitHubDiffMetadataFetchGateway', () => {
  describe('fetchDiffMetadata', () => {
    it('should parse base and head SHAs from GitHub PR API', () => {
      const stubExecutor = () =>
        new GitHubPullRequestResponseBuilder()
          .withBase({ sha: 'base-sha-abc' })
          .withHead({ sha: 'head-sha-def' })
          .build();

      const gateway = new GitHubDiffMetadataFetchGateway(stubExecutor);
      const result = gateway.fetchDiffMetadata('owner/repo', 42);

      expect(result.baseSha).toBe('base-sha-abc');
      expect(result.headSha).toBe('head-sha-def');
      expect(result.startSha).toBe('base-sha-abc');
    });

    it('should use base SHA as startSha since GitHub does not use start_sha', () => {
      const stubExecutor = () =>
        new GitHubPullRequestResponseBuilder()
          .withBase({ sha: 'same-base' })
          .withHead({ sha: 'some-head' })
          .build();

      const gateway = new GitHubDiffMetadataFetchGateway(stubExecutor);
      const result = gateway.fetchDiffMetadata('owner/repo', 10);

      expect(result.startSha).toBe(result.baseSha);
    });

    it('should call the correct GitHub API endpoint', () => {
      let capturedCommand = '';
      const stubExecutor = (command: string) => {
        capturedCommand = command;
        return new GitHubPullRequestResponseBuilder()
          .withBase({ sha: 'a' })
          .withHead({ sha: 'b' })
          .build();
      };

      const gateway = new GitHubDiffMetadataFetchGateway(stubExecutor);
      gateway.fetchDiffMetadata('owner/repo', 42);

      expect(capturedCommand).toContain('repos/owner/repo/pulls/42');
    });
  });
});
