import type {
  ProjectConfigGateway,
  ProjectTabGateway,
} from '@/frontend/modules/projectSelection/entities/projectSelection.gateway.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';
import type { ProjectConfig } from '@/frontend/shared/shell/projectSelection.js';

export type OpenedProjectTab =
  | { readonly kind: 'loaded'; readonly config: ProjectConfig }
  | { readonly kind: 'refused'; readonly error: string }
  | { readonly kind: 'unreachable' };

/** Legacy `activateProjectTab` + `loadProjectConfigFromPath`: remember the tab, then read the config. */
export class OpenProjectTabUseCase implements UseCase<string, Promise<OpenedProjectTab>> {
  constructor(
    private readonly projectConfigGateway: ProjectConfigGateway,
    private readonly projectTabGateway: ProjectTabGateway,
  ) {}

  async execute(projectPath: string): Promise<OpenedProjectTab> {
    this.projectTabGateway.writeActiveTab(projectPath);
    try {
      const answer = await this.projectConfigGateway.fetchProjectConfig(projectPath);
      if (answer.kind === 'loaded') this.projectTabGateway.writeCurrentProject(projectPath);
      return answer;
    } catch {
      return { kind: 'unreachable' };
    }
  }
}
