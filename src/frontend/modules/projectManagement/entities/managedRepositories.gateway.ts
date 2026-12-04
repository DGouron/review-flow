import type { Repository } from '@/frontend/shared/shell/projectSelection.js';

/** The server answers the whole repository list after a change, or refuses with its message. */
export type RepositoryChange =
  | { readonly kind: 'changed'; readonly repositories: readonly Repository[] }
  | { readonly kind: 'refused'; readonly error: string | null };

/** Each method rejects when the server cannot be reached. */
export interface ManagedRepositoriesGateway {
  add(localPath: string): Promise<RepositoryChange>;
  remove(localPath: string): Promise<RepositoryChange>;
  setEnabled(localPath: string, enabled: boolean): Promise<RepositoryChange>;
}
