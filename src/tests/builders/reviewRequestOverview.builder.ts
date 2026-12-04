import type { ReviewRequestOverview } from '@/modules/review-brief/entities/reviewBrief/reviewRequestOverview.gateway.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class ReviewRequestOverviewBuilder extends EntityBuilder<
  ReviewRequestOverview,
  ReviewRequestOverview
> {
  constructor() {
    super({
      title: 'Add VAT to invoices',
      description: 'Invoices must show VAT per line.',
      headSha: 'aaa111',
    });
  }

  withTitle(title: ReviewRequestOverview['title']): this {
    this.props.title = title;
    return this;
  }

  withDescription(description: ReviewRequestOverview['description']): this {
    this.props.description = description;
    return this;
  }

  withHeadSha(headSha: ReviewRequestOverview['headSha']): this {
    this.props.headSha = headSha;
    return this;
  }

  build(): ReviewRequestOverview {
    return structuredClone(this.props);
  }
}
