import type { MotionRoot } from '@/frontend/shared/browser/worktreePoolMotion.js';
import { AnimeWorktreePoolMotion } from '@/frontend/shared/browser/worktreePoolMotion.js';
import { flushPendingWork } from '@/tests/helpers/frontend/flushPendingWork.js';

type Animation = { readonly targets: unknown; readonly parameters: Record<string, unknown> };

class RecordingAnime {
  animations: Animation[] = [];

  animate(targets: unknown, parameters: Record<string, unknown>): void {
    this.animations.push({ targets, parameters });
  }

  stagger(step: number): string {
    return `stagger ${step}`;
  }
}

class FakeMotionRoot implements MotionRoot {
  constructor(private readonly elements: Record<string, string[]>) {}

  querySelectorAll(selectors: string): string[] {
    return this.elements[selectors] ?? [];
  }

  querySelector(selectors: string): string | null {
    return this.elements[selectors]?.[0] ?? null;
  }
}

const POOL_ROOT = new FakeMotionRoot({
  '.worktree-metric-value': ['total', 'active'],
  '.worktree-row': ['row-42'],
  '.worktree-metric-value[data-metric="active"]': ['active'],
});

function motion(root: MotionRoot, options: { reducedMotion?: boolean; loads?: unknown } = {}) {
  const anime = new RecordingAnime();
  let loadCount = 0;
  const adapter = new AnimeWorktreePoolMotion(root, options.reducedMotion ?? false, async () => {
    loadCount += 1;
    return 'loads' in options ? options.loads : anime;
  });
  return { adapter, anime, loadCount: () => loadCount };
}

describe('AnimeWorktreePoolMotion', () => {
  it('fades the counters in, then the rows, loading anime.js once', async () => {
    const { adapter, anime, loadCount } = motion(POOL_ROOT);

    adapter.revealPool();
    await flushPendingWork();
    adapter.revealPool();
    await flushPendingWork();

    expect(loadCount()).toBe(1);
    expect(anime.animations.slice(0, 2)).toEqual([
      {
        targets: ['total', 'active'],
        parameters: expect.objectContaining({ duration: 400, delay: 'stagger 40' }),
      },
      {
        targets: ['row-42'],
        parameters: expect.objectContaining({ duration: 260, delay: 'stagger 25' }),
      },
    ]);
  });

  it('flashes only the counters it finds', async () => {
    const { adapter, anime } = motion(POOL_ROOT);

    adapter.flashMetrics(['active', 'stale']);
    await flushPendingWork();

    expect(anime.animations).toEqual([
      { targets: ['active'], parameters: expect.objectContaining({ duration: 600 }) },
    ]);
  });

  it('does nothing under reduced motion, without counters, or without anime.js', async () => {
    const reduced = motion(POOL_ROOT, { reducedMotion: true });
    const empty = motion(new FakeMotionRoot({}));
    const missing = motion(POOL_ROOT, { loads: { default: null } });

    reduced.adapter.revealPool();
    reduced.adapter.flashMetrics(['active']);
    empty.adapter.revealPool();
    empty.adapter.flashMetrics(['active']);
    missing.adapter.revealPool();
    await flushPendingWork();

    expect(reduced.loadCount()).toBe(0);
    expect(empty.anime.animations).toEqual([]);
    expect(missing.anime.animations).toEqual([]);
  });

  it('survives a failed load and retries on the next animation', async () => {
    const anime = new RecordingAnime();
    let attempts = 0;
    const adapter = new AnimeWorktreePoolMotion(POOL_ROOT, false, async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('offline');
      return anime;
    });

    adapter.revealPool();
    await flushPendingWork();
    adapter.revealPool();
    await flushPendingWork();

    expect(attempts).toBe(2);
    expect(anime.animations).toHaveLength(2);
  });
});
