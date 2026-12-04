import type { AgentPreset } from '@/modules/setup-wizard/entities/agentPreset/agentPreset.schema.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class AgentPresetBuilder extends EntityBuilder<AgentPreset, AgentPreset> {
  constructor() {
    super({ preset: 'backend', agents: ['architecture', 'solid', 'testing'] });
  }

  withPreset(preset: AgentPreset['preset']): this {
    this.props.preset = preset;
    return this;
  }

  withAgents(agents: AgentPreset['agents']): this {
    this.props.agents = structuredClone(agents);
    return this;
  }

  build(): AgentPreset {
    return structuredClone(this.props);
  }
}
