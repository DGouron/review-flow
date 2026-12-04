import type { RoutingPolicy } from '@/modules/review-execution/entities/modelRouting/modelRouting.schema.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class RoutingPolicyBuilder extends EntityBuilder<RoutingPolicy, RoutingPolicy> {
  constructor() {
    super({ haikuMaxLines: 50, sonnetMaxLines: 500 });
  }

  build(): RoutingPolicy {
    return structuredClone(this.props);
  }
}
