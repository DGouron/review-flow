import type { ProjectConfig } from '@/frontend/shared/shell/projectSelection.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class ProjectConfigBuilder extends EntityBuilder<Mutable<ProjectConfig>, ProjectConfig> {
  constructor() {
    super({
      platform: 'github',
      provider: 'anthropic',
      model: 'sonnet-4',
      defaultModel: 'sonnet-4',
      reviewSkill: 'review-front',
      reviewFollowupSkill: 'review-followup',
      reviewSlaHours: null,
      qualityThreshold: null,
      rawConfig: {},
    });
  }

  onGitlab(): this {
    this.props.platform = 'gitlab';
    return this;
  }

  withoutPlatform(): this {
    this.props.platform = null;
    return this;
  }

  withEngine(provider: string | null, model: string | null): this {
    this.props.provider = provider;
    this.props.model = model;
    return this;
  }

  withReviewSlaHours(hours: number): this {
    this.props.reviewSlaHours = hours;
    return this;
  }

  withRawConfig(rawConfig: Record<string, unknown>): this {
    this.props.rawConfig = { ...rawConfig };
    return this;
  }

  withQualityThreshold(qualityThreshold: string | null): this {
    this.props.qualityThreshold = qualityThreshold;
    return this;
  }

  build(): ProjectConfig {
    return structuredClone(this.props);
  }
}
