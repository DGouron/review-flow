import type {
  ManagedRepositoriesGateway,
  RepositoryChange,
} from '@/frontend/modules/projectManagement/entities/managedRepositories.gateway.js';

/** Answers every change with `answer` and records what was asked. */
export class StubManagedRepositoriesGateway implements ManagedRepositoriesGateway {
  readonly requests: string[] = [];

  constructor(public answer: RepositoryChange | Error = { kind: 'changed', repositories: [] }) {}

  async add(localPath: string): Promise<RepositoryChange> {
    return this.respond(`add ${localPath}`);
  }

  async remove(localPath: string): Promise<RepositoryChange> {
    return this.respond(`remove ${localPath}`);
  }

  async setEnabled(localPath: string, enabled: boolean): Promise<RepositoryChange> {
    return this.respond(`${enabled ? 'enable' : 'disable'} ${localPath}`);
  }

  private respond(request: string): RepositoryChange {
    this.requests.push(request);
    if (this.answer instanceof Error) throw this.answer;
    return this.answer;
  }
}
