import type { TextSize } from '@/frontend/modules/stats/entities/readerPreferences.js';
import type { StatsPageBrowser } from '@/frontend/modules/stats/interface-adapters/controllers/statsPage.controller.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { RecordingChartCanvas } from '@/tests/stubs/frontend/recordingCanvas.stub.js';

/** The browser around the stats page: frames run when the test says so, canvases are recorded. */
export class FakeStatsPageBrowser implements StatsPageBrowser {
  readonly appliedLanguages: Language[] = [];
  readonly appliedTextSizes: TextSize[] = [];
  readonly navigations: string[] = [];
  readonly canvases = new Map<string, RecordingChartCanvas>();
  iconRefreshCount = 0;
  reloadCount = 0;
  private pendingFrames: Array<() => void> = [];
  private readonly resizeListeners = new Set<() => void>();

  constructor(canvasIds: readonly string[] = []) {
    for (const canvasId of canvasIds) this.canvases.set(canvasId, new RecordingChartCanvas());
  }

  applyLanguage(language: Language): void {
    this.appliedLanguages.push(language);
  }

  applyTextSize(size: TextSize): void {
    this.appliedTextSizes.push(size);
  }

  refreshIcons(): void {
    this.iconRefreshCount += 1;
  }

  requestFrame(task: () => void): () => void {
    this.pendingFrames.push(task);
    return () => {
      this.pendingFrames = this.pendingFrames.filter((pending) => pending !== task);
    };
  }

  onResize(listener: () => void): () => void {
    this.resizeListeners.add(listener);
    return () => this.resizeListeners.delete(listener);
  }

  findCanvas(canvasId: string): RecordingChartCanvas | null {
    return this.canvases.get(canvasId) ?? null;
  }

  pixelRatio(): number {
    return 1;
  }

  navigateTo(url: string): void {
    this.navigations.push(url);
  }

  reload(): void {
    this.reloadCount += 1;
  }

  runFrames(): void {
    const frames = this.pendingFrames;
    this.pendingFrames = [];
    for (const frame of frames) frame();
  }

  pendingFrameCount(): number {
    return this.pendingFrames.length;
  }

  resize(): void {
    for (const listener of this.resizeListeners) listener();
  }

  resizeListenerCount(): number {
    return this.resizeListeners.size;
  }

  paintCount(canvasId: string): number {
    return this.canvases.get(canvasId)?.paintCount() ?? 0;
  }
}
