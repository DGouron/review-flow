import type { ReviewTimeoutAnswer } from '@/frontend/modules/settings/entities/globalReviewSettings.js';
import type {
  GlobalReviewSettingsGateway,
  ProjectConfigRead,
  ProjectConfigSave,
  ProjectSettingsGateway,
  RepositoryListGateway,
} from '@/frontend/modules/settings/entities/settings.gateway.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { Repository } from '@/frontend/shared/shell/projectSelection.js';

export class StubProjectSettingsGateway implements ProjectSettingsGateway {
  readonly patches: Array<{ projectPath: string; patch: Readonly<Record<string, unknown>> }> = [];

  constructor(
    public read: ProjectConfigRead | Error = { kind: 'loaded', rawConfig: { reviewSlaHours: 48 } },
    public save: ProjectConfigSave | Error = { kind: 'saved', rawConfig: { reviewSlaHours: 48 } },
  ) {}

  async fetchProjectConfig(): Promise<ProjectConfigRead> {
    if (this.read instanceof Error) throw this.read;
    return this.read;
  }

  async saveProjectConfig(
    projectPath: string,
    patch: Readonly<Record<string, unknown>>,
  ): Promise<ProjectConfigSave> {
    this.patches.push({ projectPath, patch });
    if (this.save instanceof Error) throw this.save;
    return this.save;
  }
}

export class StubRepositoryListGateway implements RepositoryListGateway {
  constructor(public answer: readonly Repository[] | Error = []) {}

  async fetchRepositories(): Promise<readonly Repository[]> {
    if (this.answer instanceof Error) throw this.answer;
    return this.answer;
  }
}

/** Answers every read and save with the configured values and records what was posted. */
export class StubGlobalReviewSettingsGateway implements GlobalReviewSettingsGateway {
  readonly posted: string[] = [];
  model: string | null | Error = 'sonnet';
  triggerMode: string | null | Error = 'semi-auto';
  reviewTimeout: ReviewTimeoutAnswer | null | Error = { minutes: 45, min: 10, max: null };
  accepted = true;
  savedMinutes: number | null | Error = 60;
  languageSave: Error | null = null;

  async fetchModel(): Promise<string | null> {
    return this.answer(this.model);
  }

  async saveModel(model: string): Promise<boolean> {
    this.posted.push(`model ${model}`);
    return this.accepted;
  }

  async fetchTriggerMode(): Promise<string | null> {
    return this.answer(this.triggerMode);
  }

  async saveTriggerMode(triggerMode: string): Promise<boolean> {
    this.posted.push(`triggerMode ${triggerMode}`);
    return this.accepted;
  }

  async fetchReviewTimeout(): Promise<ReviewTimeoutAnswer | null> {
    return this.answer(this.reviewTimeout);
  }

  async saveReviewTimeout(minutes: number): Promise<number | null> {
    this.posted.push(`reviewTimeout ${minutes}`);
    return this.answer(this.savedMinutes);
  }

  async saveInterfaceLanguage(language: Language): Promise<void> {
    this.posted.push(`language ${language}`);
    if (this.languageSave) throw this.languageSave;
  }

  private answer<Value>(value: Value | Error): Value {
    if (value instanceof Error) throw value;
    return value;
  }
}
