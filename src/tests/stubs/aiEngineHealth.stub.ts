import type { AiEngineHealthGateway } from '@/modules/cli-configuration/entities/aiEngineHealth/aiEngineHealth.gateway.js';
import type { AiEngineProbeResult } from '@/modules/cli-configuration/entities/aiEngineHealth/aiEngineHealth.js';
import type { AiProviderId } from '@/modules/shared-kernel/entities/aiProvider/aiProvider.js';

export class StubAiEngineHealthGateway implements AiEngineHealthGateway {
  private readonly results = new Map<AiProviderId, AiEngineProbeResult>();

  setProbeResult(provider: AiProviderId, result: AiEngineProbeResult): void {
    this.results.set(provider, result);
  }

  async probe(provider: AiProviderId): Promise<AiEngineProbeResult> {
    return (
      this.results.get(provider) ?? {
        available: true,
        detail: 'ok',
        remediation: null,
      }
    );
  }
}
