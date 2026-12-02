import { composeWorktrees } from '@/frontend/modules/worktrees/worktrees.composition.js';
import { worktreesTranslations } from '@/frontend/modules/worktrees/worktrees.translations.js';
import { AnimeWorktreePoolMotion } from '@/frontend/shared/browser/worktreePoolMotion.js';
import type { ViewSlot } from '@/frontend/shared/shell/viewSlot.js';

const ANIME_MODULE_PATH = 'vendor/anime.esm.min.js';

async function loadVendoredAnime(): Promise<unknown> {
  const animeUrl = new URL(ANIME_MODULE_PATH, document.baseURI).href;
  const animeModule: unknown = await import(/* @vite-ignore */ animeUrl);
  return animeModule;
}

/** Worktrees — `#worktree-section` in `#view-worktrees` (lot 251). */
export const worktreesSlot: ViewSlot = {
  translations: [worktreesTranslations],
  mount(ports) {
    const section = document.getElementById('worktree-section');
    if (!section) return () => {};
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return composeWorktrees({
      httpClient: ports.httpClient,
      scheduler: ports.scheduler,
      translator: ports.translator,
      language: ports.language,
      navigation: ports.navigation,
      navigationBadges: ports.navigationBadges,
      worktreeHealth: ports.worktreeHealth,
      notifier: ports.notifier,
      reviewJobs: ports.reviewJobs,
      motion: new AnimeWorktreePoolMotion(section, prefersReducedMotion, loadVendoredAnime),
      intents: ports.intents,
    }).mount(section);
  },
};
