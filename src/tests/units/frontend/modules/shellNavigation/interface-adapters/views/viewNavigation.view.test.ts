import { ViewNavigationPresenter } from '@/frontend/modules/shellNavigation/interface-adapters/presenters/viewNavigation.presenter.js';
import { viewNavigationView } from '@/frontend/modules/shellNavigation/interface-adapters/views/viewNavigation.view.js';
import { shellNavigationTranslations } from '@/frontend/modules/shellNavigation/shellNavigation.translations.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';

function presenter() {
  return new ViewNavigationPresenter(new DictionaryTranslator('en', [shellNavigationTranslations]));
}

describe('viewNavigationView', () => {
  it('renders the legacy navigation buttons', () => {
    const markup = viewNavigationView(
      presenter().present({
        activeView: 'queue',
        badges: { queue: 4, team: 0, worktrees: 0, tribunalLive: true },
        isOverview: false,
      }),
    ).toString();

    expect(markup).toContain(
      '<button type="button" class="nav-button is-active" data-action="view" data-view="queue" aria-current="page">Reviews<span class="count">4</span></button>',
    );
    expect(markup).toContain(
      '<button type="button" class="nav-button" data-action="view" data-view="tribunal" aria-current="false"><span class="dot dot-live tribunal-live-dot" aria-hidden="true"></span>Courtroom<span class="nav-live-pill mono">LIVE</span></button>',
    );
    expect(markup).toContain(
      '<button type="button" class="nav-button" data-action="view" data-view="monitoring" aria-current="false">Monitoring</button>',
    );
  });
});
