import type {
  ReviewRequestCloseGateway,
  ReviewRequestCloseInput,
} from '@/modules/platform-integration/entities/reviewRequestClose/reviewRequestClose.gateway.js';
import type { ArgvCommandExecutor } from '@/shared/foundation/commandExecutor.js';

export class GitLabReviewRequestCloseCliGateway implements ReviewRequestCloseGateway {
  constructor(private readonly executor: ArgvCommandExecutor) {}

  async close(input: ReviewRequestCloseInput): Promise<void> {
    this.executor('glab', ['mr', 'close', String(input.mrNumber), '--repo', input.projectPath]);
  }
}
