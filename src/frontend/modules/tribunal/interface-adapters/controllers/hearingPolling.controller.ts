import type { Cancel, Scheduler } from '@/frontend/shared/foundation/scheduler.js';

export const HEARING_POLL_INTERVAL_MILLISECONDS = 4000;

/**
 * Legacy `createTribunalPoller`: refreshes at once then every 4 s, never two refreshes at a time,
 * and stops for good when a refresh answers `false` (restarted by the next `start`).
 */
export class HearingPollingController {
  private cancelInterval: Cancel | null = null;
  private refreshing = false;

  constructor(
    private readonly scheduler: Scheduler,
    private readonly refresh: () => Promise<boolean>,
  ) {}

  start(): void {
    if (this.cancelInterval !== null) return;
    void this.tick();
    this.cancelInterval = this.scheduler.every(HEARING_POLL_INTERVAL_MILLISECONDS, () => {
      void this.tick();
    });
  }

  stop(): void {
    this.cancelInterval?.();
    this.cancelInterval = null;
  }

  isRunning(): boolean {
    return this.cancelInterval !== null;
  }

  private async tick(): Promise<void> {
    if (this.refreshing) return;
    this.refreshing = true;
    try {
      const keepGoing = await this.refresh();
      if (!keepGoing) this.stop();
    } catch {
      return;
    } finally {
      this.refreshing = false;
    }
  }
}
