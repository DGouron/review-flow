import { describe, expect, it } from 'vitest';

import { GitHubReviewRequestCloseCliGateway } from '@/modules/platform-integration/interface-adapters/gateways/cli/reviewRequestClose.github.cli.gateway.js';
import { GitLabReviewRequestCloseCliGateway } from '@/modules/platform-integration/interface-adapters/gateways/cli/reviewRequestClose.gitlab.cli.gateway.js';

describe('ReviewRequestCloseCliGateways', () => {
  it('GitHub gateway calls gh pr close with --repo and never passes --delete-branch', async () => {
    const calls: Array<{ command: string; args: string[] }> = [];
    const gateway = new GitHubReviewRequestCloseCliGateway((command, args) => {
      calls.push({ command, args });
      return '';
    });

    await gateway.close({ projectPath: 'acme/app', mrNumber: 4801 });

    expect(calls).toEqual([{ command: 'gh', args: ['pr', 'close', '4801', '--repo', 'acme/app'] }]);
    expect(calls[0]?.args).not.toContain('--delete-branch');
    expect(calls[0]?.args).not.toContain('-d');
  });

  it('GitLab gateway calls glab mr close with --repo and does not delete the source branch', async () => {
    const calls: Array<{ command: string; args: string[] }> = [];
    const gateway = new GitLabReviewRequestCloseCliGateway((command, args) => {
      calls.push({ command, args });
      return '';
    });

    await gateway.close({ projectPath: 'group/sub/app', mrNumber: 123 });

    expect(calls).toEqual([
      { command: 'glab', args: ['mr', 'close', '123', '--repo', 'group/sub/app'] },
    ]);
    expect(calls[0]?.args.join(' ')).not.toContain('delete');
    expect(calls[0]?.args.join(' ')).not.toContain('remove-source-branch');
  });
});
