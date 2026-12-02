import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export type ReviewFilePayload = {
  filename: string;
  mrNumber: string;
  title: string;
  type: string;
  size: number;
  date: string;
};

/** One report of `/api/reviews`. */
export class ReviewFilePayloadBuilder extends EntityBuilder<ReviewFilePayload, ReviewFilePayload> {
  constructor() {
    super({
      filename: '2026-12-01-MR-12-review.md',
      mrNumber: '12',
      title: 'Add rate limiting',
      type: 'review',
      size: 2048,
      date: '2026-12-01 10:00',
    });
  }

  named(filename: string): this {
    this.props.filename = filename;
    return this;
  }

  followup(): this {
    this.props.type = 'followup';
    return this;
  }

  build(): ReviewFilePayload {
    return structuredClone(this.props);
  }
}
