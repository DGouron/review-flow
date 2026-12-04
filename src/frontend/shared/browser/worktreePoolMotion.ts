/** The SPEC-173 animations of the worktree counters and rows. */
export interface WorktreePoolMotion {
  /** Fades the counters in, then the rows. */
  revealPool(): void;
  /** Flashes the counters whose `data-metric` is listed. */
  flashMetrics(metricKeys: readonly string[]): void;
}

export interface MotionRoot {
  querySelectorAll(selectors: string): ArrayLike<unknown>;
  querySelector(selectors: string): unknown;
}

type AnimeApi = {
  animate(targets: unknown, parameters: Readonly<Record<string, unknown>>): unknown;
  stagger(step: number): unknown;
};

export type AnimeLoader = () => Promise<unknown>;

function isAnimeApi(candidate: unknown): candidate is AnimeApi {
  return (
    typeof candidate === 'object' &&
    candidate !== null &&
    'animate' in candidate &&
    typeof candidate.animate === 'function' &&
    'stagger' in candidate &&
    typeof candidate.stagger === 'function'
  );
}

/** Legacy `animateWorktreeMetrics` + `flashChangedMetrics`: the vendored anime.js, loaded on first use. */
export class AnimeWorktreePoolMotion implements WorktreePoolMotion {
  private anime: AnimeApi | null = null;

  constructor(
    private readonly root: MotionRoot,
    private readonly prefersReducedMotion: boolean,
    private readonly loadAnime: AnimeLoader,
  ) {}

  revealPool(): void {
    if (this.prefersReducedMotion) return;
    void this.reveal();
  }

  flashMetrics(metricKeys: readonly string[]): void {
    if (this.prefersReducedMotion || metricKeys.length === 0) return;
    const counters = metricKeys
      .map((key) => this.root.querySelector(`.worktree-metric-value[data-metric="${key}"]`))
      .filter((counter) => counter !== null && counter !== undefined);
    if (counters.length === 0) return;
    void this.flash(counters);
  }

  private async reveal(): Promise<void> {
    const anime = await this.loadedAnime();
    if (anime === null) return;
    const counters = this.root.querySelectorAll('.worktree-metric-value');
    if (counters.length === 0) return;
    anime.animate(counters, {
      opacity: [{ from: 0, to: 1 }],
      translateY: [{ from: 4, to: 0 }],
      duration: 400,
      delay: anime.stagger(40),
      easing: 'easeOutQuad',
    });
    const rows = this.root.querySelectorAll('.worktree-row');
    if (rows.length === 0) return;
    anime.animate(rows, {
      opacity: [{ from: 0, to: 1 }],
      translateY: [{ from: 2, to: 0 }],
      duration: 260,
      delay: anime.stagger(25),
      easing: 'easeOutQuad',
    });
  }

  private async flash(counters: readonly unknown[]): Promise<void> {
    const anime = await this.loadedAnime();
    if (anime === null) return;
    anime.animate(counters, {
      backgroundColor: [{ from: 'rgba(255, 138, 61, 0.18)', to: 'rgba(255, 138, 61, 0)' }],
      duration: 600,
      easing: 'easeOutQuad',
    });
  }

  private async loadedAnime(): Promise<AnimeApi | null> {
    if (this.anime !== null) return this.anime;
    try {
      const loaded = await this.loadAnime();
      this.anime = isAnimeApi(loaded) ? loaded : null;
    } catch {
      this.anime = null;
    }
    return this.anime;
  }
}
