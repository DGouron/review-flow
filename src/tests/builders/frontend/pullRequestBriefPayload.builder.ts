import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export type PullRequestBriefPayload = {
  mrNumber: number;
  headSha: string;
  generatedAt: string;
  what: string;
  problem: string;
  risks: string[];
  toCheck: string[];
  size: { additions: number; deletions: number; changedFiles: number };
  areas?: unknown;
};

/** The `POST /api/mr-tracking/brief` answer (spec 232). */
export class PullRequestBriefPayloadBuilder extends EntityBuilder<
  PullRequestBriefPayload,
  PullRequestBriefPayload
> {
  constructor() {
    super({
      mrNumber: 42,
      headSha: 'a1b2c3d',
      generatedAt: '2026-12-02T09:55:00.000Z',
      what: 'Adds a login endpoint.',
      problem: 'Users could not sign in.',
      risks: ['Session fixation', 'Rate limiting'],
      toCheck: ['Try a wrong password'],
      size: { additions: 1200, deletions: 30, changedFiles: 7 },
      areas: ['auth', 'api'],
    });
  }

  withoutAreas(): this {
    delete this.props.areas;
    return this;
  }

  withAreas(areas: unknown): this {
    this.props.areas = structuredClone(areas);
    return this;
  }

  withBlankWhat(): this {
    this.props.what = '   ';
    return this;
  }

  build(): PullRequestBriefPayload {
    return structuredClone(this.props);
  }
}
