import {
  getAiProviderDescriptor,
  type AiProviderDescriptor,
  type AiProviderId,
} from '@/modules/shared-kernel/entities/aiProvider/aiProvider.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type AiProviderDescriptorProps = { provider: AiProviderId };

export class AiProviderDescriptorBuilder extends EntityBuilder<
  AiProviderDescriptorProps,
  AiProviderDescriptor
> {
  constructor() {
    super({ provider: 'anthropic' });
  }

  withProvider(provider: AiProviderId): this {
    this.props.provider = provider;
    return this;
  }

  build(): AiProviderDescriptor {
    return structuredClone(getAiProviderDescriptor(this.props.provider));
  }
}
