import type { TribunalSession } from '@/frontend/modules/tribunal/entities/tribunalSession.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';

/** `refresh`: a project was just opened, its tribunal state must be read. */
export type ProjectFollowUp = 'refresh' | 'none';

/** Tracks the last loaded project (legacy `currentProjectPath`): set on load, cleared by the overview tab. */
export class FollowTribunalProjectUseCase implements UseCase<ProjectSelection, ProjectFollowUp> {
  constructor(private readonly session: TribunalSession) {}

  execute(selection: ProjectSelection): ProjectFollowUp {
    if (selection.kind === 'overview') {
      this.session.projectPath = null;
      return 'none';
    }
    if (selection.status !== 'loaded') return 'none';
    this.session.projectPath = selection.path;
    return selection.origin === 'opened' ? 'refresh' : 'none';
  }
}
