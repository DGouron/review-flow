import type { ProjectSettingsGateway } from '@/frontend/modules/settings/entities/settings.gateway.js';
import type {
  SettingsFormProblem,
  SettingsFormValues,
} from '@/frontend/modules/settings/entities/settingsForm.js';
import {
  projectConfigPatch,
  settingsFormProblem,
} from '@/frontend/modules/settings/entities/settingsForm.js';
import type { UseCase } from '@/frontend/shared/foundation/useCase.js';

export type SettingsSaveRequest = {
  readonly projectPath: string;
  readonly values: SettingsFormValues;
};

export type SettingsSave =
  | { readonly kind: 'invalid'; readonly problem: SettingsFormProblem }
  | { readonly kind: 'refused'; readonly error: string | null }
  | { readonly kind: 'unreachable' }
  | { readonly kind: 'saved'; readonly rawConfig: Readonly<Record<string, unknown>> | null };

/** Validates the form like the server, then patches the project config. */
export class SaveSettingsUseCase implements UseCase<SettingsSaveRequest, Promise<SettingsSave>> {
  constructor(private readonly projectSettingsGateway: ProjectSettingsGateway) {}

  async execute(request: SettingsSaveRequest): Promise<SettingsSave> {
    const problem = settingsFormProblem(request.values);
    if (problem !== null) return { kind: 'invalid', problem };
    try {
      return await this.projectSettingsGateway.saveProjectConfig(
        request.projectPath,
        projectConfigPatch(request.values),
      );
    } catch {
      return { kind: 'unreachable' };
    }
  }
}
