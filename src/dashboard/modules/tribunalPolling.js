/**
 * Dashboard module — Stateless HTTP polling for the Live 3D Tribunal Courtroom (SPEC-242).
 */

export const TRIBUNAL_POLL_INTERVAL_MS = 4000;

export async function fetchTribunalOverview(projectPath, fetchImplementation = fetch) {
  const response = await fetchImplementation(
    `/api/tribunal?path=${encodeURIComponent(projectPath)}`,
    { cache: 'no-store' },
  );
  if (!response.ok) {
    throw new Error(`Tribunal overview request failed: ${response.status}`);
  }
  return response.json();
}

export async function fetchTribunalHearing(jobId, fetchImplementation = fetch) {
  const response = await fetchImplementation(`/api/tribunal/${encodeURIComponent(jobId)}`, {
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(`Tribunal hearing request failed: ${response.status}`);
  }
  return response.json();
}

export function createTribunalPoller({ refresh, intervalMs = TRIBUNAL_POLL_INTERVAL_MS }) {
  /** @type {ReturnType<typeof setInterval> | null} */
  let timer = null;
  let refreshing = false;

  async function tick() {
    if (refreshing) return;
    refreshing = true;
    try {
      const keepGoing = await refresh();
      if (keepGoing === false && timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    } catch {
      // Transient failure; retry on next tick while active.
    } finally {
      refreshing = false;
    }
  }

  return {
    start() {
      if (timer !== null) return;
      void tick();
      timer = setInterval(() => void tick(), intervalMs);
    },
    stop() {
      if (timer === null) return;
      clearInterval(timer);
      timer = null;
    },
    isRunning() {
      return timer !== null;
    },
  };
}
