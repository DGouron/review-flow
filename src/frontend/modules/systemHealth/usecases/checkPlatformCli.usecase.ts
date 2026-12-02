import type { PlatformCliGateway } from '@/frontend/modules/systemHealth/entities/systemHealth.gateway.js';
import type { PlatformHealth } from '@/frontend/modules/systemHealth/entities/systemHealth.js';
import type { NoticeChange } from '@/frontend/modules/systemHealth/usecases/checkAiEngine.usecase.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';
import type { ProjectPlatform } from '@/frontend/shared/shell/projectSelection.js';

export type PlatformCliCheck = {
  readonly health: PlatformHealth;
  readonly notice: NoticeChange;
};

/** Legacy `checkGitCliStatus`: an authenticated CLI hides the login notice, anything else shows it. */
export class CheckPlatformCliUseCase implements UseCase<
  ProjectPlatform,
  Promise<PlatformCliCheck>
> {
  constructor(private readonly platformCliGateway: PlatformCliGateway) {}

  async execute(platform: ProjectPlatform): Promise<PlatformCliCheck> {
    try {
      const status = await this.platformCliGateway.fetchStatus(platform);
      if (status.available && status.authenticated) {
        return {
          health: { platform, state: 'ok', user: status.username ?? '', message: null },
          notice: 'hide',
        };
      }
      return {
        health: { platform, state: 'error', user: null, message: status.message ?? '' },
        notice: 'show',
      };
    } catch {
      return {
        health: { platform, state: 'error', user: null, message: null },
        notice: 'unchanged',
      };
    }
  }
}
