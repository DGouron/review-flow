import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export type PendingReviewPayload = {
  identifier: string;
  projectPath: string;
  mrNumber: number;
  platform: string;
  title: string;
  mrUrl: string;
  createdAt: string;
};

/** One entry of `/api/pending-reviews`. */
export class PendingReviewPayloadBuilder extends EntityBuilder<
  PendingReviewPayload,
  PendingReviewPayload
> {
  constructor() {
    super({
      identifier: 'pending-21',
      projectPath: 'acme/api',
      mrNumber: 21,
      platform: 'gitlab',
      title: 'fix(auth): refresh tokens',
      mrUrl: 'https://gitlab.example.com/acme/api/-/merge_requests/21',
      createdAt: '2026-12-02T09:00:00.000Z',
    });
  }

  withMergeRequest(mrNumber: number): this {
    this.props.mrNumber = mrNumber;
    this.props.identifier = `pending-${mrNumber}`;
    return this;
  }

  build(): PendingReviewPayload {
    return structuredClone(this.props);
  }
}
