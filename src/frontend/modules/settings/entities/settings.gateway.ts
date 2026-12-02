import type { ReviewTimeoutAnswer } from '@/frontend/modules/settings/entities/globalReviewSettings.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import type { Repository } from '@/frontend/shared/shell/projectSelection.js';

export type ProjectConfigRead =
  | { readonly kind: 'loaded'; readonly rawConfig: Readonly<Record<string, unknown>> }
  | { readonly kind: 'refused'; readonly error: string | null };

/** `rawConfig` is the saved config the server answers, `null` when it answers none. */
export type ProjectConfigSave =
  | { readonly kind: 'saved'; readonly rawConfig: Readonly<Record<string, unknown>> | null }
  | { readonly kind: 'refused'; readonly error: string | null };

/** Each method rejects when the server cannot be reached (or, for a read, answers no JSON). */
export interface ProjectSettingsGateway {
  fetchProjectConfig(projectPath: string): Promise<ProjectConfigRead>;
  saveProjectConfig(
    projectPath: string,
    patch: Readonly<Record<string, unknown>>,
  ): Promise<ProjectConfigSave>;
}

export interface RepositoryListGateway {
  /** Rejects when the server cannot be reached. */
  fetchRepositories(): Promise<readonly Repository[]>;
}

/** Reads answer `null` when the server keeps no value; each method rejects when unreachable. */
export interface GlobalReviewSettingsGateway {
  fetchModel(): Promise<string | null>;
  saveModel(model: string): Promise<boolean>;
  fetchTriggerMode(): Promise<string | null>;
  saveTriggerMode(triggerMode: string): Promise<boolean>;
  fetchReviewTimeout(): Promise<ReviewTimeoutAnswer | null>;
  /** The stored minutes, or `null` when the server refused them. */
  saveReviewTimeout(minutes: number): Promise<number | null>;
  saveInterfaceLanguage(language: Language): Promise<void>;
}
