import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type ProjectConfigPayload = {
  github: boolean;
  gitlab: boolean;
  provider: string;
  model: string;
  defaultModel: string;
  reviewSkill: string;
  reviewFollowupSkill: string;
  reviewSlaHours?: number;
  qualityThreshold?: string;
  dormantThresholdDays?: number;
};

/** The `config` of a successful `/api/project-config` answer (`projectConfig.routes.ts`, normalized). */
export class ProjectConfigPayloadBuilder extends EntityBuilder<
  ProjectConfigPayload,
  ProjectConfigPayload
> {
  constructor() {
    super({
      github: true,
      gitlab: false,
      provider: 'anthropic',
      model: 'sonnet-4',
      defaultModel: 'sonnet-4',
      reviewSkill: 'review-front',
      reviewFollowupSkill: 'review-followup',
    });
  }

  onGitlab(): this {
    this.props.gitlab = true;
    this.props.github = false;
    return this;
  }

  withEngine(provider: string, model: string): this {
    this.props.provider = provider;
    this.props.model = model;
    return this;
  }

  withReviewSlaHours(hours: number): this {
    this.props.reviewSlaHours = hours;
    return this;
  }

  withDormantThresholdDays(days: number): this {
    this.props.dormantThresholdDays = days;
    return this;
  }

  withQualityThreshold(grade: string): this {
    this.props.qualityThreshold = grade;
    return this;
  }

  build(): ProjectConfigPayload {
    return structuredClone(this.props);
  }
}
