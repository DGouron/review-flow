import type { ActiveViewGateway } from '@/frontend/modules/shellNavigation/entities/activeView.gateway.js';
import type { BrowserStorage } from '@/frontend/shared/foundation/browserStorage.js';
import type { ShellViewName } from '@/frontend/shared/shell/navigation.js';
import { parseShellView } from '@/frontend/shared/shell/navigation.js';

export const ACTIVE_VIEW_STORAGE_KEY = 'review-flow-active-view';

export class ActiveViewStorageGateway implements ActiveViewGateway {
  constructor(private readonly storage: BrowserStorage) {}

  read(): ShellViewName {
    return parseShellView(this.storage.read(ACTIVE_VIEW_STORAGE_KEY)) ?? 'queue';
  }

  write(view: ShellViewName): void {
    this.storage.write(ACTIVE_VIEW_STORAGE_KEY, view);
  }
}
