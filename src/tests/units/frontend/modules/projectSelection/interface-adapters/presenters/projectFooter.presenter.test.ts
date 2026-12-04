import { ProjectFooterPresenter } from '@/frontend/modules/projectSelection/interface-adapters/presenters/projectFooter.presenter.js';
import { projectSelectionTranslations } from '@/frontend/modules/projectSelection/projectSelection.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { ProjectConfigBuilder } from '@/tests/builders/frontend/projectConfig.builder.js';

function presenter(language: Language = 'en') {
  return new ProjectFooterPresenter(
    new DictionaryTranslator(language, [projectSelectionTranslations]),
  );
}

describe('ProjectFooterPresenter', () => {
  it('shows the loading status and hides the config info while loading', () => {
    expect(presenter().present({ kind: 'loading' })).toEqual({
      status: { className: 'config-status loading', text: 'Loading...', withErrorIcon: false },
      info: null,
      slaLabel: null,
    });
  });

  it('shows the path, the platform, the active engine, the skills and the SLA of a loaded project', () => {
    const viewModel = presenter().present({
      kind: 'loaded',
      projectPath: '/repos/api',
      config: new ProjectConfigBuilder()
        .onGitlab()
        .withEngine('anthropic', 'opus-4')
        .withReviewSlaHours(12)
        .build(),
    });

    expect(viewModel).toEqual({
      status: { className: 'config-status success', text: '/repos/api', withErrorIcon: false },
      info: {
        platformLabel: 'GitLab',
        engineCaption: 'AI engine',
        engineLabel: 'Anthropic / opus-4',
        skills: 'review-front / review-followup',
      },
      slaLabel: '12h',
    });
  });

  it('defaults the SLA to 24 h, the platform to GitHub and the engine to Anthropic sonnet-4', () => {
    const viewModel = presenter().present({
      kind: 'loaded',
      projectPath: '/repos/api',
      config: new ProjectConfigBuilder().withoutPlatform().withEngine(null, null).build(),
    });

    expect(viewModel.slaLabel).toBe('24h');
    expect(viewModel.info?.platformLabel).toBe('GitHub');
    expect(viewModel.info?.engineLabel).toBe('Anthropic / sonnet-4');
  });

  it('shows the refusal or the loading error with the error icon', () => {
    expect(
      presenter().present({ kind: 'refused', error: 'Missing fields: reviewSkill' }).status,
    ).toEqual({
      className: 'config-status error',
      text: 'Missing fields: reviewSkill',
      withErrorIcon: true,
    });
    expect(presenter('fr').present({ kind: 'unreachable' }).status.text).toBe(
      'Erreur de chargement',
    );
  });

  it('translates the engine caption in french', () => {
    const viewModel = presenter('fr').present({
      kind: 'loaded',
      projectPath: '/repos/api',
      config: new ProjectConfigBuilder().build(),
    });

    expect(viewModel.info?.engineCaption).toBe('moteur IA');
  });
});
