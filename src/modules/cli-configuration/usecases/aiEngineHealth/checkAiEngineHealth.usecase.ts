import type { AiEngineHealthGateway } from '@/modules/cli-configuration/entities/aiEngineHealth/aiEngineHealth.gateway.js';
import {
  buildAiEngineHealthStatus,
  type AiEngineHealthStatus,
} from '@/modules/cli-configuration/entities/aiEngineHealth/aiEngineHealth.js';
import type { ProjectConfigGateway } from '@/modules/cli-configuration/entities/projectConfig/projectConfig.gateway.js';
import {
  DEFAULT_AI_PROVIDER,
  getAiProviderDescriptor,
  isAiProviderId,
  UNSUPPORTED_AI_PROVIDER_ERROR,
  type AiProviderId,
} from '@/modules/shared-kernel/entities/aiProvider/aiProvider.js';

export interface CheckAiEngineHealthInput {
  provider?: string;
  projectPath?: string;
}

export type CheckAiEngineHealthResult =
  | { status: 'ok'; health: AiEngineHealthStatus }
  | { status: 'invalid'; reason: string };

export interface CheckAiEngineHealthDependencies {
  healthGateway: AiEngineHealthGateway;
  projectConfigGateway: ProjectConfigGateway;
}

export class CheckAiEngineHealthUseCase {
  constructor(private readonly deps: CheckAiEngineHealthDependencies) {}

  async execute(input: CheckAiEngineHealthInput): Promise<CheckAiEngineHealthResult> {
    let provider: AiProviderId = DEFAULT_AI_PROVIDER;
    let model = getAiProviderDescriptor(DEFAULT_AI_PROVIDER).defaultModel;

    if (input.projectPath && input.projectPath.trim().length > 0) {
      const readResult = this.deps.projectConfigGateway.read(input.projectPath.trim());
      if (readResult.status === 'ok') {
        provider = readResult.config.provider ?? DEFAULT_AI_PROVIDER;
        model =
          readResult.config.model ??
          readResult.config.defaultModel ??
          getAiProviderDescriptor(provider).defaultModel;
      }
    }

    if (input.provider !== undefined && input.provider.trim().length > 0) {
      const candidate = input.provider.trim();
      if (!isAiProviderId(candidate)) {
        return { status: 'invalid', reason: UNSUPPORTED_AI_PROVIDER_ERROR };
      }
      provider = candidate;
      model = getAiProviderDescriptor(provider).defaultModel;
    }

    const probe = await this.deps.healthGateway.probe(provider);
    return {
      status: 'ok',
      health: buildAiEngineHealthStatus(provider, model, probe),
    };
  }
}
