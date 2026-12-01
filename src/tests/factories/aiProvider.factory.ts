import {
  getAiProviderDescriptor,
  type AiProviderDescriptor,
  type AiProviderId,
} from '@/modules/shared-kernel/entities/aiProvider/aiProvider.js';

export class AiProviderFactory {
  static createDescriptor(provider: AiProviderId = 'anthropic'): AiProviderDescriptor {
    return getAiProviderDescriptor(provider);
  }
}
