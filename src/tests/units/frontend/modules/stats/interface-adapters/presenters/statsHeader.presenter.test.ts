import { StatsHeaderPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsHeader.presenter.js';
import { statsTranslations } from '@/frontend/modules/stats/stats.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';

function presenter(language: Language = 'en'): StatsHeaderPresenter {
  return new StatsHeaderPresenter(new DictionaryTranslator(language, [statsTranslations]));
}

describe('StatsHeaderPresenter', () => {
  it('offers one option per project and selects the current one', () => {
    const options = presenter().present({
      projects: [
        { name: 'alpha', path: '/repo/a' },
        { name: 'beta', path: '/repo/b' },
      ],
      currentProjectPath: '/repo/b',
    });

    expect(options).toEqual([
      { value: '/repo/a', label: 'alpha', selected: false },
      { value: '/repo/b', label: 'beta', selected: true },
    ]);
  });

  it('selects nothing when the page has no project', () => {
    const options = presenter().present({
      projects: [{ name: 'alpha', path: '/repo/a' }],
      currentProjectPath: null,
    });

    expect(options[0].selected).toBe(false);
  });

  it('labels the header in english and french', () => {
    expect(presenter('en').presentLabels()).toEqual({
      currentView: 'Project statistics',
      back: 'Back to dashboard',
      recalculate: 'Recalculate',
      project: 'Project',
    });
    expect(presenter('fr').presentLabels()).toEqual({
      currentView: 'Statistiques du projet',
      back: 'Retour au dashboard',
      recalculate: 'Recalculer',
      project: 'Projet',
    });
  });
});
