import type { ProjectRemotesGateway } from '@/frontend/modules/reviewQueue/entities/reviewQueue.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

/** The git remote of the project, to recognise its jobs and pending reviews; `null` when unknown. */
export class LoadProjectRemoteUseCase implements UseCase<string, Promise<string | null>> {
  constructor(private readonly gateway: ProjectRemotesGateway) {}

  async execute(projectPath: string): Promise<string | null> {
    try {
      return await this.gateway.remoteUrlOf(projectPath);
    } catch {
      return null;
    }
  }
}
