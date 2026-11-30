import {
  formatActiveEngineLabel,
  getAiProviderDescriptor,
  type AiProviderId,
} from '@/modules/shared-kernel/entities/aiProvider/aiProvider.js';

export type AiEngineProbeResult = {
  available: boolean;
  detail: string;
  remediation: string | null;
};

export type AiEngineHealthStatus = {
  provider: AiProviderId;
  providerDisplayName: string;
  model: string;
  engineLabel: string;
  available: boolean;
  statusLabel: string;
  detail: string;
  remediation: string | null;
};

export function buildAiEngineHealthStatus(
  provider: AiProviderId,
  model: string,
  probe: AiEngineProbeResult,
): AiEngineHealthStatus {
  const descriptor = getAiProviderDescriptor(provider);
  const statusLabel = probe.available
    ? `Connecté · ${descriptor.displayName}`
    : `Moteur IA indisponible pour ${descriptor.displayName}`;

  return {
    provider,
    providerDisplayName: descriptor.displayName,
    model,
    engineLabel: formatActiveEngineLabel(provider, model),
    available: probe.available,
    statusLabel,
    detail: probe.detail,
    remediation: probe.remediation,
  };
}
