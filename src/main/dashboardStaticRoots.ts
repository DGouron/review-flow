import { join } from 'node:path';

/**
 * Folders served under `/dashboard/`, first match wins. From the build, `dist/dashboard` holds both the
 * legacy copy and the Vite output. From the sources (`yarn dev`), legacy files stay live from
 * `src/dashboard` and the Vite pages (`app.html`, `assets/`) come from `dist/dashboard`.
 */
export function dashboardStaticRoots(mainDirectory: string): string[] {
  const servedDashboard = join(mainDirectory, '..', 'dashboard');
  const builtDashboard = join(mainDirectory, '..', '..', 'dist', 'dashboard');
  return servedDashboard === builtDashboard ? [builtDashboard] : [servedDashboard, builtDashboard];
}
