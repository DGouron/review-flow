import { ViewNavigationPresenter } from '@/frontend/modules/shellNavigation/interface-adapters/presenters/viewNavigation.presenter.js';
import { shellNavigationTranslations } from '@/frontend/modules/shellNavigation/shellNavigation.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import type { NavigationBadges } from '@/frontend/shared/shell/navigation.js';

const NO_BADGES: NavigationBadges = { queue: 0, team: 0, worktrees: 0, tribunalLive: false };

function presenter(language: Language = 'en') {
  return new ViewNavigationPresenter(
    new DictionaryTranslator(language, [shellNavigationTranslations]),
  );
}

describe('ViewNavigationPresenter', () => {
  it('lists the five views in order and marks the active one', () => {
    const viewModel = presenter().present({
      activeView: 'team',
      badges: NO_BADGES,
      isOverview: false,
    });

    expect(viewModel.buttons.map((button) => button.label)).toEqual([
      'Reviews',
      'Courtroom',
      'Team',
      'Worktrees',
      'Monitoring',
    ]);
    expect(viewModel.buttons.map((button) => button.ariaCurrent)).toEqual([
      'false',
      'false',
      'page',
      'false',
      'false',
    ]);
    expect(viewModel.ariaLabel).toBe('Views');
  });

  it('shows positive counts only, and the tribunal live state', () => {
    const viewModel = presenter().present({
      activeView: 'queue',
      badges: { queue: 7, team: 0, worktrees: 3, tribunalLive: true },
      isOverview: false,
    });

    expect(viewModel.buttons.map((button) => button.count)).toEqual([7, null, null, 3, null]);
    expect(viewModel.buttons[1].isLive).toBe(true);
    expect(viewModel.projectCount).toBe('7');
    expect(viewModel.projectCountHidden).toBe(false);
  });

  it('hides the project switcher count on the overview', () => {
    const viewModel = presenter().present({
      activeView: 'queue',
      badges: NO_BADGES,
      isOverview: true,
    });

    expect(viewModel.projectCountHidden).toBe(true);
  });

  it('translates the views in french', () => {
    const viewModel = presenter('fr').present({
      activeView: 'queue',
      badges: NO_BADGES,
      isOverview: false,
    });

    expect(viewModel.buttons.map((button) => button.label)).toEqual([
      'Reviews',
      'Tribunal',
      'Équipe',
      'Worktrees',
      'Monitoring',
    ]);
    expect(viewModel.ariaLabel).toBe('Vues');
  });
});
