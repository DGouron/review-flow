import type { SetupCompletionGateway } from '@/frontend/modules/setupWizard/entities/setupCompletion.gateway.js';
import type { BrowserStorage } from '@/frontend/shared/foundation/browserStorage.js';
import type { StorageChanges } from '@/frontend/shared/foundation/storageChanges.js';

export const SETUP_COMPLETED_STORAGE_KEY = 'reviewflow.setup.completed';

export class SetupCompletionStorageGateway implements SetupCompletionGateway {
  constructor(
    private readonly storage: BrowserStorage,
    private readonly storageChanges: StorageChanges,
  ) {}

  announceCompletion(completedAt: number): void {
    this.storage.write(SETUP_COMPLETED_STORAGE_KEY, String(completedAt));
  }

  onCompletedInAnotherTab(listener: () => void): () => void {
    return this.storageChanges.onChange(SETUP_COMPLETED_STORAGE_KEY, listener);
  }
}
