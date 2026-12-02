export type StatsProject = {
  readonly name: string;
  readonly path: string;
};

/** The project the page shows, from its `?path=` query; an empty path means none. */
export function projectPathOfQuery(search: string): string | null {
  return new URLSearchParams(search).get('path') || null;
}

/** The server route `/stats` redirects to this page with the same `?path=`. */
export function statsPageLocationOf(projectPath: string): string {
  return `/stats?path=${encodeURIComponent(projectPath)}`;
}
