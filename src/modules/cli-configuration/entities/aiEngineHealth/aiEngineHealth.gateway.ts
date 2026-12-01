import type { AiEngineProbeResult } from '@/modules/cli-configuration/entities/aiEngineHealth/aiEngineHealth.js';
import type { AiProviderId } from '@/modules/shared-kernel/entities/aiProvider/aiProvider.js';

export interface AiEngineHealthGateway {
  probe(provider: AiProviderId): Promise<AiEngineProbeResult>;
}
