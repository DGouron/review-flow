import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export type SizeBlockPayload = {
  mrId: string;
  mrNumber: number;
  title: string;
  url: string;
  platform: string;
  projectName: string;
  projectPath: string;
  countedLines: number;
  budget: number;
  blockedAt: string;
};

/** One block of `/api/size-blocks`. */
export class SizeBlockPayloadBuilder extends EntityBuilder<SizeBlockPayload, SizeBlockPayload> {
  constructor() {
    super({
      mrId: 'gitlab-acme/api-30',
      mrNumber: 30,
      title: 'refactor: split the billing module',
      url: 'https://gitlab.example.com/acme/api/-/merge_requests/30',
      platform: 'gitlab',
      projectName: 'api',
      projectPath: '/repos/api',
      countedLines: 1800,
      budget: 600,
      blockedAt: '2026-12-02T09:30:00.000Z',
    });
  }

  inProject(projectPath: string): this {
    this.props.projectPath = projectPath;
    return this;
  }

  build(): SizeBlockPayload {
    return structuredClone(this.props);
  }
}
