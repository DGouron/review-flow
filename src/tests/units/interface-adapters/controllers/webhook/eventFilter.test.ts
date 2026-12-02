import { vi } from 'vitest';

import { GitHubPullRequestEventBuilder } from '@/tests/builders/gitHubEvent.builder.js';
import { GitLabMergeRequestEventBuilder } from '@/tests/builders/gitLabEvent.builder.js';

vi.mock('../../../../../config/loader.js', () => ({
  loadConfig: vi.fn(() => ({
    user: {
      gitlabUsername: 'claude-reviewer',
      githubUsername: 'claude-reviewer',
    },
  })),
}));

import type { GitHubPullRequestReviewEvent } from '@/modules/platform-integration/entities/github/githubPullRequestReviewEvent.guard.js';
import {
  filterGitLabEvent,
  filterGitLabMrUpdate,
  filterGitLabMrClose,
  filterGitLabMrMerge,
  filterGitLabMrApprove,
  filterGitHubEvent,
  filterGitHubLabelEvent,
  filterGitHubPrClose,
  filterGitHubPrMerge,
  filterGitHubPrUpdate,
  filterGitHubPullRequestReviewEvent,
  REVIEW_TRIGGER_LABEL,
} from '@/modules/platform-integration/interface-adapters/controllers/webhook/eventFilter.js';

import { loadConfig } from '../../../../../config/loader.js';

describe('filterGitLabEvent', () => {
  describe('when MR is opened with reviewer assigned', () => {
    it('should process when claude-reviewer is newly added as reviewer', () => {
      const event = new GitLabMergeRequestEventBuilder()
        .withReviewerAdded('claude-reviewer')
        .build();

      const result = filterGitLabEvent(event);

      expect(result.shouldProcess).toBe(true);
      expect(result.reason).toContain('claude-reviewer');
      if (result.shouldProcess) {
        expect(result.mergeRequestNumber).toBe(42);
        expect(result.projectPath).toBe('test-org/test-project');
      }
    });
  });

  describe('when MR is draft', () => {
    it('should not process draft MRs', () => {
      const event = new GitLabMergeRequestEventBuilder().withDraftMergeRequest().build();
      event.changes = {
        reviewers: {
          previous: [],
          current: [{ username: 'claude-reviewer' }],
        },
      };

      const result = filterGitLabEvent(event);

      expect(result.shouldProcess).toBe(false);
      expect(result.reason).toContain('draft');
    });
  });

  describe('when reviewer is not claude-reviewer', () => {
    it('should not process when different reviewer is added', () => {
      const event = new GitLabMergeRequestEventBuilder()
        .withReviewerAdded('other-reviewer')
        .build();

      const result = filterGitLabEvent(event);

      expect(result.shouldProcess).toBe(false);
      expect(result.reason).toContain('claude-reviewer');
    });
  });

  describe('when MR is not in opened state', () => {
    it('should not process closed MRs', () => {
      const event = new GitLabMergeRequestEventBuilder().withClosedMergeRequest().build();

      const result = filterGitLabEvent(event);

      expect(result.shouldProcess).toBe(false);
      expect(result.reason).toContain('closed');
    });

    it('should not process merged MRs', () => {
      const event = new GitLabMergeRequestEventBuilder().withMergedMergeRequest().build();

      const result = filterGitLabEvent(event);

      expect(result.shouldProcess).toBe(false);
      expect(result.reason).toContain('merged');
    });
  });

  describe('when object_kind is not merge_request', () => {
    it('should not process non-MR events', () => {
      const event = new GitLabMergeRequestEventBuilder()
        .withObjectKind('push' as 'merge_request')
        .build();

      const result = filterGitLabEvent(event);

      expect(result.shouldProcess).toBe(false);
      expect(result.reason).toContain('Not a merge request');
    });
  });

  describe('when reviewer was already assigned (no change)', () => {
    it('should not process when no reviewer change detected', () => {
      const event = new GitLabMergeRequestEventBuilder()
        .withReviewers([{ username: 'claude-reviewer', name: 'Claude' }])
        .build();

      const result = filterGitLabEvent(event);

      expect(result.shouldProcess).toBe(false);
      expect(result.reason).toContain('was not added as reviewer');
    });
  });

  describe('when reviewer was in previous and current', () => {
    it('should not trigger when reviewer was already present', () => {
      const event = new GitLabMergeRequestEventBuilder()
        .withObjectAttributes({ action: 'update' })
        .withReviewers([{ username: 'claude-reviewer', name: 'Claude' }])
        .withChanges({
          reviewers: {
            previous: [{ username: 'claude-reviewer' }],
            current: [{ username: 'claude-reviewer' }],
          },
        })
        .build();

      const result = filterGitLabEvent(event);

      expect(result.shouldProcess).toBe(false);
    });
  });
});

describe('filterGitLabMrUpdate', () => {
  describe('when MR receives update action', () => {
    it('should process update events for followup', () => {
      const event = new GitLabMergeRequestEventBuilder().withUpdateAction().build();

      const result = filterGitLabMrUpdate(event);

      expect(result.shouldProcess).toBe(true);
      if (result.shouldProcess) {
        expect(result.isFollowup).toBe(true);
      }
      expect(result.reason).toContain('updated');
    });
  });

  describe('when MR is draft', () => {
    it('should not process draft MR updates', () => {
      const event = new GitLabMergeRequestEventBuilder()
        .withObjectAttributes({
          action: 'update',
          draft: true,
        })
        .build();

      const result = filterGitLabMrUpdate(event);

      expect(result.shouldProcess).toBe(false);
      expect(result.reason).toContain('draft');
    });
  });

  describe('when action is not update', () => {
    it('should not process open actions', () => {
      const event = new GitLabMergeRequestEventBuilder()
        .withObjectAttributes({ action: 'open' })
        .build();

      const result = filterGitLabMrUpdate(event);

      expect(result.shouldProcess).toBe(false);
      expect(result.reason).toContain('open');
    });
  });

  describe('when MR state is not opened', () => {
    it('should not process closed MR updates', () => {
      const event = new GitLabMergeRequestEventBuilder()
        .withObjectAttributes({
          state: 'closed',
          action: 'update',
        })
        .build();

      const result = filterGitLabMrUpdate(event);

      expect(result.shouldProcess).toBe(false);
      expect(result.reason).toContain('closed');
    });
  });
});

describe('filterGitLabMrClose', () => {
  describe('when MR is closed', () => {
    it('should detect closure for cleanup', () => {
      const event = new GitLabMergeRequestEventBuilder().withClosedMergeRequest().build();

      const result = filterGitLabMrClose(event);

      expect(result.shouldProcess).toBe(true);
      expect(result.reason).toContain('closed');
      if (result.shouldProcess) {
        expect(result.mergeRequestNumber).toBe(42);
      }
    });
  });

  describe('when action is not close', () => {
    it('should not process non-close actions', () => {
      const event = new GitLabMergeRequestEventBuilder()
        .withObjectAttributes({ action: 'update' })
        .build();

      const result = filterGitLabMrClose(event);

      expect(result.shouldProcess).toBe(false);
    });
  });

  describe('when state is not closed', () => {
    it('should not process if state mismatch', () => {
      const event = new GitLabMergeRequestEventBuilder()
        .withObjectAttributes({
          action: 'close',
          state: 'opened',
        })
        .build();

      const result = filterGitLabMrClose(event);

      expect(result.shouldProcess).toBe(false);
    });
  });
});

describe('filterGitLabMrMerge', () => {
  describe('when MR is merged', () => {
    it('should detect merge event', () => {
      const event = new GitLabMergeRequestEventBuilder().withMergedMergeRequest().build();

      const result = filterGitLabMrMerge(event);

      expect(result.shouldProcess).toBe(true);
      expect(result.reason).toContain('merged');
      if (result.shouldProcess) {
        expect(result.mergeRequestNumber).toBe(42);
        expect(result.projectPath).toBe('test-org/test-project');
      }
    });
  });

  describe('when action is not merge', () => {
    it('should not process non-merge actions', () => {
      const event = new GitLabMergeRequestEventBuilder()
        .withObjectAttributes({ action: 'update' })
        .build();

      const result = filterGitLabMrMerge(event);

      expect(result.shouldProcess).toBe(false);
      expect(result.reason).toContain('update');
    });
  });

  describe('when state is not merged', () => {
    it('should not process if state mismatch', () => {
      const event = new GitLabMergeRequestEventBuilder()
        .withObjectAttributes({
          action: 'merge',
          state: 'opened',
        })
        .build();

      const result = filterGitLabMrMerge(event);

      expect(result.shouldProcess).toBe(false);
      expect(result.reason).toContain('opened');
    });
  });
});

describe('filterGitLabMrApprove', () => {
  describe('when MR is approved', () => {
    it('should detect approval event', () => {
      const event = new GitLabMergeRequestEventBuilder().withApprovedAction().build();

      const result = filterGitLabMrApprove(event);

      expect(result.shouldProcess).toBe(true);
      expect(result.reason).toContain('approved');
      if (result.shouldProcess) {
        expect(result.mergeRequestNumber).toBe(42);
        expect(result.projectPath).toBe('test-org/test-project');
      }
    });
  });

  describe('when action is not approved', () => {
    it('should not process non-approved actions', () => {
      const event = new GitLabMergeRequestEventBuilder()
        .withObjectAttributes({ action: 'update' })
        .build();

      const result = filterGitLabMrApprove(event);

      expect(result.shouldProcess).toBe(false);
      expect(result.reason).toContain('update');
    });
  });
});

describe('filterGitHubEvent', () => {
  describe('when PR has review_requested action with correct reviewer', () => {
    it('should process when claude-reviewer is requested', () => {
      const event = new GitHubPullRequestEventBuilder()
        .withReviewRequestedFrom('claude-reviewer')
        .build();

      const result = filterGitHubEvent(event);

      expect(result.shouldProcess).toBe(true);
      expect(result.reason).toContain('claude-reviewer');
      if (result.shouldProcess) {
        expect(result.mergeRequestNumber).toBe(123);
        expect(result.projectPath).toBe('test-owner/test-repo');
      }
    });
  });

  describe('when action is not review_requested', () => {
    it('should not process opened action', () => {
      const event = new GitHubPullRequestEventBuilder().withAction('opened').build();

      const result = filterGitHubEvent(event);

      expect(result.shouldProcess).toBe(false);
      expect(result.reason).toContain('opened');
    });
  });

  describe('when PR is draft', () => {
    it('should process draft PRs when review is requested', () => {
      const event = new GitHubPullRequestEventBuilder()
        .withAction('review_requested')
        .withRequestedReviewer({ login: 'claude-reviewer' })
        .withPullRequest({ draft: true })
        .build();

      const result = filterGitHubEvent(event);

      expect(result.shouldProcess).toBe(true);
    });
  });

  describe('when requested reviewer is not claude-reviewer', () => {
    it('should not process when different reviewer requested', () => {
      const event = new GitHubPullRequestEventBuilder()
        .withReviewRequestedFrom('other-reviewer')
        .build();

      const result = filterGitHubEvent(event);

      expect(result.shouldProcess).toBe(false);
      expect(result.reason).toContain('other-reviewer');
    });
  });

  describe('when PR state is not open', () => {
    it('should not process closed PRs', () => {
      const event = new GitHubPullRequestEventBuilder()
        .withAction('review_requested')
        .withRequestedReviewer({ login: 'claude-reviewer' })
        .withPullRequest({ state: 'closed' })
        .build();

      const result = filterGitHubEvent(event);

      expect(result.shouldProcess).toBe(false);
      expect(result.reason).toContain('closed');
    });
  });
});

describe('filterGitHubPrClose', () => {
  describe('when PR is closed', () => {
    it('should detect closure for cleanup', () => {
      const event = new GitHubPullRequestEventBuilder().withClosedPullRequest().build();

      const result = filterGitHubPrClose(event);

      expect(result.shouldProcess).toBe(true);
      expect(result.reason).toContain('closed');
      if (result.shouldProcess) {
        expect(result.mergeRequestNumber).toBe(123);
      }
    });
  });

  describe('when action is not closed', () => {
    it('should not process non-closed actions', () => {
      const event = new GitHubPullRequestEventBuilder().withAction('opened').build();

      const result = filterGitHubPrClose(event);

      expect(result.shouldProcess).toBe(false);
    });
  });

  describe('when state is not closed', () => {
    it('should not process if state mismatch', () => {
      const event = new GitHubPullRequestEventBuilder()
        .withAction('closed')
        .withPullRequest({ state: 'open' })
        .build();

      const result = filterGitHubPrClose(event);

      expect(result.shouldProcess).toBe(false);
    });
  });

  describe('when PR was merged', () => {
    it('should leave a merged PR to the merge filter', () => {
      const event = new GitHubPullRequestEventBuilder().withMergedPullRequest().build();

      const result = filterGitHubPrClose(event);

      expect(result.shouldProcess).toBe(false);
    });
  });
});

describe('filterGitHubPrMerge', () => {
  it('should detect a merged PR', () => {
    const event = new GitHubPullRequestEventBuilder().withMergedPullRequest().build();

    const result = filterGitHubPrMerge(event);

    expect(result.shouldProcess).toBe(true);
    if (result.shouldProcess) {
      expect(result.mergeRequestNumber).toBe(123);
      expect(result.projectPath).toBe('test-owner/test-repo');
    }
  });

  it('should not process a PR closed without merge', () => {
    const event = new GitHubPullRequestEventBuilder().withClosedPullRequest().build();

    const result = filterGitHubPrMerge(event);

    expect(result.shouldProcess).toBe(false);
  });

  it('should not process a non-closed action', () => {
    const event = new GitHubPullRequestEventBuilder().withAction('opened').build();

    const result = filterGitHubPrMerge(event);

    expect(result.shouldProcess).toBe(false);
  });
});

describe('filterGitHubLabelEvent', () => {
  describe('when needs-review label is added', () => {
    it('should process when needs-review label is added', () => {
      const event = new GitHubPullRequestEventBuilder().withLabel(REVIEW_TRIGGER_LABEL).build();

      const result = filterGitHubLabelEvent(event);

      expect(result.shouldProcess).toBe(true);
      expect(result.reason).toContain(REVIEW_TRIGGER_LABEL);
      if (result.shouldProcess) {
        expect(result.mergeRequestNumber).toBe(123);
        expect(result.projectPath).toBe('test-owner/test-repo');
      }
    });
  });

  describe('when different label is added', () => {
    it('should not process other labels', () => {
      const event = new GitHubPullRequestEventBuilder().withLabel('bug').build();

      const result = filterGitHubLabelEvent(event);

      expect(result.shouldProcess).toBe(false);
      expect(result.reason).toContain('bug');
      expect(result.reason).toContain(REVIEW_TRIGGER_LABEL);
    });
  });

  describe('when action is not labeled', () => {
    it('should not process non-labeled actions', () => {
      const event = new GitHubPullRequestEventBuilder().withAction('opened').build();

      const result = filterGitHubLabelEvent(event);

      expect(result.shouldProcess).toBe(false);
      expect(result.reason).toContain('opened');
    });
  });

  describe('when PR is draft', () => {
    it('should process draft PRs when the needs-review label is added', () => {
      const event = new GitHubPullRequestEventBuilder().withLabel(REVIEW_TRIGGER_LABEL).build();
      event.pull_request.draft = true;

      const result = filterGitHubLabelEvent(event);

      expect(result.shouldProcess).toBe(true);
      expect(result.reason).toContain(REVIEW_TRIGGER_LABEL);
    });
  });

  describe('when PR is closed', () => {
    it('should not process closed PRs', () => {
      const event = new GitHubPullRequestEventBuilder().withLabel(REVIEW_TRIGGER_LABEL).build();
      event.pull_request.state = 'closed';

      const result = filterGitHubLabelEvent(event);

      expect(result.shouldProcess).toBe(false);
      expect(result.reason).toContain('closed');
    });
  });
});

describe('filterGitHubPrUpdate', () => {
  describe('when PR receives synchronize action on open non-draft PR', () => {
    it('should process synchronize events as followup', () => {
      const event = new GitHubPullRequestEventBuilder()
        .withAction('synchronize')
        .withPullRequest({ state: 'open', draft: false })
        .build();

      const result = filterGitHubPrUpdate(event);

      expect(result.shouldProcess).toBe(true);
      if (result.shouldProcess) {
        expect(result.isFollowup).toBe(true);
        expect(result.mergeRequestNumber).toBe(123);
        expect(result.projectPath).toBe('test-owner/test-repo');
      }
    });
  });

  describe('when PR state is closed', () => {
    it('should not process synchronize events on closed PRs', () => {
      const event = new GitHubPullRequestEventBuilder()
        .withAction('synchronize')
        .withPullRequest({ state: 'closed', draft: false })
        .build();

      const result = filterGitHubPrUpdate(event);

      expect(result.shouldProcess).toBe(false);
      expect(result.reason).toContain('not open');
    });
  });

  describe('when PR is a draft', () => {
    it('should not process synchronize events on draft PRs', () => {
      const event = new GitHubPullRequestEventBuilder()
        .withAction('synchronize')
        .withPullRequest({ state: 'open', draft: true })
        .build();

      const result = filterGitHubPrUpdate(event);

      expect(result.shouldProcess).toBe(false);
      expect(result.reason).toContain('draft');
    });
  });

  describe('when action is not synchronize', () => {
    it('should not process opened action', () => {
      const event = new GitHubPullRequestEventBuilder().withAction('opened').build();

      const result = filterGitHubPrUpdate(event);

      expect(result.shouldProcess).toBe(false);
      expect(result.reason).toContain('not synchronize');
    });
  });
});

describe('filterGitLabEvent with empty gitlabUsername', () => {
  it('should not process when gitlabUsername is empty', () => {
    vi.mocked(loadConfig).mockReturnValueOnce({
      user: { gitlabUsername: '', githubUsername: 'claude-reviewer' },
    } as ReturnType<typeof loadConfig>);
    const event = new GitLabMergeRequestEventBuilder().withReviewerAdded('claude-reviewer').build();

    const result = filterGitLabEvent(event);

    expect(result.shouldProcess).toBe(false);
  });
});

describe('filterGitHubEvent with empty githubUsername', () => {
  it('should not process when githubUsername is empty', () => {
    vi.mocked(loadConfig).mockReturnValueOnce({
      user: { gitlabUsername: 'claude-reviewer', githubUsername: '' },
    } as ReturnType<typeof loadConfig>);
    const event = new GitHubPullRequestEventBuilder()
      .withReviewRequestedFrom('claude-reviewer')
      .build();

    const result = filterGitHubEvent(event);

    expect(result.shouldProcess).toBe(false);
  });
});

describe('FilterResult type narrowing', () => {
  it('should have all required fields when shouldProcess is true', () => {
    const event = new GitHubPullRequestEventBuilder()
      .withReviewRequestedFrom('claude-reviewer')
      .build();

    const result = filterGitHubEvent(event);

    if (result.shouldProcess) {
      expect(result.mergeRequestNumber).toBe(123);
      expect(result.projectPath).toBe('test-owner/test-repo');
      expect(result.mergeRequestUrl).toBeDefined();
      expect(result.sourceBranch).toBeDefined();
      expect(result.targetBranch).toBeDefined();
    }
  });
});

describe('filterGitHubPullRequestReviewEvent', () => {
  function buildEvent(
    overrides: {
      action?: string;
      reviewState?: string;
    } = {},
  ): GitHubPullRequestReviewEvent {
    return {
      action: overrides.action ?? 'submitted',
      review: {
        id: 99,
        state: overrides.reviewState ?? 'approved',
        user: { login: 'alice' },
      },
      pull_request: {
        number: 7,
        state: 'open',
        html_url: 'https://github.com/test-owner/test-repo/pull/7',
      },
      repository: {
        full_name: 'test-owner/test-repo',
        html_url: 'https://github.com/test-owner/test-repo',
        clone_url: 'https://github.com/test-owner/test-repo.git',
      },
      sender: { login: 'alice' },
    };
  }

  it('processes a submitted approval', () => {
    const result = filterGitHubPullRequestReviewEvent(buildEvent());

    expect(result.shouldProcess).toBe(true);
    if (result.shouldProcess) {
      expect(result.mergeRequestNumber).toBe(7);
      expect(result.projectPath).toBe('test-owner/test-repo');
      expect(result.reviewId).toBe(99);
      expect(result.reviewerLogin).toBe('alice');
    }
  });

  it('ignores a changes_requested review', () => {
    const result = filterGitHubPullRequestReviewEvent(
      buildEvent({ reviewState: 'changes_requested' }),
    );
    expect(result.shouldProcess).toBe(false);
  });

  it('ignores a commented review', () => {
    const result = filterGitHubPullRequestReviewEvent(buildEvent({ reviewState: 'commented' }));
    expect(result.shouldProcess).toBe(false);
  });

  it('ignores a dismissed review', () => {
    const result = filterGitHubPullRequestReviewEvent(buildEvent({ reviewState: 'dismissed' }));
    expect(result.shouldProcess).toBe(false);
  });

  it('ignores an edited action', () => {
    const result = filterGitHubPullRequestReviewEvent(buildEvent({ action: 'edited' }));
    expect(result.shouldProcess).toBe(false);
  });
});
