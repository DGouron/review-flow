import type { AiEngineStatusGateway } from '@/frontend/modules/systemHealth/entities/systemHealth.gateway.js';
import type { AiEngineHealth } from '@/frontend/modules/systemHealth/entities/systemHealth.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export type NoticeChange = 'show' | 'hide' | 'unchanged';

export type AiEngineCheck = {
  readonly health: AiEngineHealth;
  readonly notice: NoticeChange;
  /** The remediation command to display, `null` to leave the previous one. */
  readonly remediation: string | null;
};

/**
 * Legacy `checkClaudeStatus`: an available engine hides the notice; an unavailable one shows it
 * only when the server gives a remediation (the notice is never hidden otherwise).
 */
export class CheckAiEngineUseCase implements UseCase<string | null, Promise<AiEngineCheck>> {
  constructor(private readonly aiEngineStatusGateway: AiEngineStatusGateway) {}

  async execute(projectPath: string | null): Promise<AiEngineCheck> {
    try {
      const status = await this.aiEngineStatusGateway.fetchStatus(projectPath);
      if (status.available) {
        return {
          health: { state: 'ok', detail: status.statusLabel || (status.version ?? '') },
          notice: 'hide',
          remediation: null,
        };
      }
      return {
        health: { state: 'error', detail: status.statusLabel ?? status.message ?? '' },
        notice: status.remediation ? 'show' : 'unchanged',
        remediation: status.remediation ?? '',
      };
    } catch {
      return { health: { state: 'error', detail: null }, notice: 'unchanged', remediation: null };
    }
  }
}
