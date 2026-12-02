import type { ProjectTabGateway } from '@/frontend/modules/projectSelection/entities/projectSelection.gateway.js';
import type { BrowserStorage } from '@/frontend/shared/foundation/browserStorage.js';

export const ACTIVE_TAB_STORAGE_KEY = 'review-flow-active-tab';
export const CURRENT_PROJECT_STORAGE_KEY = 'review-flow-current-project';

export class ProjectTabStorageGateway implements ProjectTabGateway {
  constructor(private readonly storage: BrowserStorage) {}

  readActiveTab(): string | null {
    return this.storage.read(ACTIVE_TAB_STORAGE_KEY);
  }

  writeActiveTab(tabId: string): void {
    this.storage.write(ACTIVE_TAB_STORAGE_KEY, tabId);
  }

  writeCurrentProject(projectPath: string): void {
    this.storage.write(CURRENT_PROJECT_STORAGE_KEY, projectPath);
  }
}
