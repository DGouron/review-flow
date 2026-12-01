import type {
  ReviewRequestCloseGateway,
  ReviewRequestCloseInput,
} from '@/modules/platform-integration/entities/reviewRequestClose/reviewRequestClose.gateway.js';
import type { ArgvCommandExecutor } from '@/shared/foundation/commandExecutor.js';

export class GitHubReviewRequestCloseCliGateway implements ReviewRequestCloseGateway {
  constructor(private readonly executor: ArgvCommandExecutor) {}

  async close(input: ReviewRequestCloseInput): Promise<void> {
    this.executor('gh', ['pr', 'close', String(input.mrNumber), '--repo', input.projectPath]);
  }
}
