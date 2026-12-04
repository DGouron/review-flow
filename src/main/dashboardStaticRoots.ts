import { join } from 'node:path';

/**
 * Folders served under `/dashboard/`, first match wins. From the build, `dist/dashboard` holds the whole
 * Vite output (pages, bundles and the copied `src/frontend/public` files). From the sources (`yarn dev`),
 * `src/frontend/public` comes first so stylesheet and vendor edits are live without a rebuild, then the
 * pages and bundles built into `dist/dashboard` by `yarn predev` / `yarn dev:frontend`.
 */
export function dashboardStaticRoots(mainDirectory: string): string[] {
  const builtDashboard = join(mainDirectory, '..', '..', 'dist', 'dashboard');
  const runsFromBuild = join(mainDirectory, '..', 'dashboard') === builtDashboard;
  if (runsFromBuild) return [builtDashboard];
  const frontendPublicFiles = join(mainDirectory, '..', 'frontend', 'public');
  return [frontendPublicFiles, builtDashboard];
}
