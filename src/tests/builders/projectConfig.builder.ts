import type { AgentDefinition } from '@/modules/review-execution/entities/progress/agentDefinition.type.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type ProjectConfigPayload = {
  github: boolean;
  gitlab: boolean;
  defaultModel: 'haiku' | 'sonnet' | 'opus';
  reviewFollowupSkill: string;
  reviewSkill?: string;
  reviewFocus?: string;
  provider?: string;
  model?: string;
  agents?: AgentDefinition[];
  review?: Record<string, unknown>;
};

const PAYLOAD_KEY_ORDER: Array<keyof ProjectConfigPayload> = [
  'github',
  'gitlab',
  'defaultModel',
  'reviewFollowupSkill',
  'reviewSkill',
  'reviewFocus',
  'provider',
  'model',
  'agents',
  'review',
];

/** The `.claude/reviews/config.json` payload of a project, as written on disk. */
export class ProjectConfigBuilder extends EntityBuilder<
  ProjectConfigPayload,
  Record<string, unknown>
> {
  constructor() {
    super({
      github: true,
      gitlab: false,
      defaultModel: 'sonnet',
      reviewFollowupSkill: 'review-followup',
      reviewSkill: 'review-front',
    });
  }

  withReviewSkill(reviewSkill: string): this {
    this.props.reviewSkill = reviewSkill;
    return this;
  }

  withoutReviewSkill(): this {
    delete this.props.reviewSkill;
    return this;
  }

  withReviewFocus(reviewFocus: string): this {
    this.props.reviewFocus = reviewFocus;
    return this;
  }

  withoutReviewFocus(): this {
    delete this.props.reviewFocus;
    return this;
  }

  withProvider(provider: string): this {
    this.props.provider = provider;
    return this;
  }

  withModel(model: string): this {
    this.props.model = model;
    return this;
  }

  withAgents(agents: AgentDefinition[]): this {
    this.props.agents = structuredClone(agents);
    return this;
  }

  withReview(review: Record<string, unknown>): this {
    this.props.review = structuredClone(review);
    return this;
  }

  build(): Record<string, unknown> {
    const payload: Record<string, unknown> = {};
    for (const key of PAYLOAD_KEY_ORDER) {
      if (this.props[key] !== undefined) {
        payload[key] = structuredClone(this.props[key]);
      }
    }
    return payload;
  }
}
