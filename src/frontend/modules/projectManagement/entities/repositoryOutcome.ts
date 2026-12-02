import type { LocalPathProblem } from '@/frontend/modules/projectManagement/entities/localPath.js';
import type { RepositoryChange } from '@/frontend/modules/projectManagement/entities/managedRepositories.gateway.js';

/** What adding, removing or toggling a repository came to. */
export type RepositoryOutcome =
  | RepositoryChange
  | { readonly kind: 'invalid'; readonly problem: LocalPathProblem }
  | { readonly kind: 'unreachable' };
