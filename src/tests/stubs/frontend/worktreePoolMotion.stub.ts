import type { WorktreePoolMotion } from '@/frontend/shared/browser/worktreePoolMotion.js';

export class RecordingWorktreePoolMotion implements WorktreePoolMotion {
  revealCount = 0;
  flashedMetrics: string[][] = [];

  revealPool(): void {
    this.revealCount += 1;
  }

  flashMetrics(metricKeys: readonly string[]): void {
    this.flashedMetrics.push([...metricKeys]);
  }
}
