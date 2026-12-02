import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type GitLabNote = {
  resolvable: boolean;
  resolved: boolean;
  body: string;
  position: { new_path: string | null; new_line: number | null } | null;
  author?: { username: string };
  created_at?: string;
};

type GitLabDiscussion = {
  id: string;
  notes: GitLabNote[];
};

type GitLabMergeRequestVersion = {
  id: number;
  base_commit_sha: string;
  head_commit_sha: string;
  start_commit_sha: string;
};

type GitLabMergeRequestData = {
  iid: number;
  title: string;
  description: string | null;
  sha: string;
  state: string;
};

/** Raw `glab api` JSON of a merge request's discussions. */
export class GitLabDiscussionsResponseBuilder extends EntityBuilder<
  { discussions: GitLabDiscussion[] },
  string
> {
  constructor() {
    super({ discussions: [] });
  }

  withDiscussions(discussions: GitLabDiscussion[]): this {
    this.props.discussions = structuredClone(discussions);
    return this;
  }

  build(): string {
    return JSON.stringify(this.props.discussions);
  }
}

/** Raw `glab api` JSON of a merge request's diff versions. */
export class GitLabVersionsResponseBuilder extends EntityBuilder<
  { versions: GitLabMergeRequestVersion[] },
  string
> {
  constructor() {
    super({ versions: [] });
  }

  withVersions(versions: GitLabMergeRequestVersion[]): this {
    this.props.versions = structuredClone(versions);
    return this;
  }

  build(): string {
    return JSON.stringify(this.props.versions);
  }
}

/** Raw `glab api` JSON of a merge request's title, description and head. */
export class GitLabMergeRequestResponseBuilder extends EntityBuilder<
  GitLabMergeRequestData,
  string
> {
  constructor() {
    super({
      iid: 42,
      title: 'Add VAT to invoices',
      description: 'Invoices must show VAT per line.',
      sha: 'aaa111',
      state: 'opened',
    });
  }

  withTitle(title: string): this {
    this.props.title = title;
    return this;
  }

  withDescription(description: string | null): this {
    this.props.description = description;
    return this;
  }

  withSha(sha: string): this {
    this.props.sha = sha;
    return this;
  }

  build(): string {
    return JSON.stringify(this.props);
  }
}
