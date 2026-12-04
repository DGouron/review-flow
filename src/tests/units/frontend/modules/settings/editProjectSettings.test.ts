import { DEFAULT_GLOBAL_REVIEW_SETTINGS } from '@/frontend/modules/settings/entities/globalReviewSettings.js';
import { SettingsDialogPresenter } from '@/frontend/modules/settings/interface-adapters/presenters/settingsDialog.presenter.js';
import { SlaPreviewPresenter } from '@/frontend/modules/settings/interface-adapters/presenters/slaPreview.presenter.js';
import { settingsTranslations } from '@/frontend/modules/settings/settings.translations.js';
import type { SettingsOpening } from '@/frontend/modules/settings/usecases/openSettings.usecase.js';
import { OpenSettingsUseCase } from '@/frontend/modules/settings/usecases/openSettings.usecase.js';
import { PreviewSlaPolicyUseCase } from '@/frontend/modules/settings/usecases/previewSlaPolicy.usecase.js';
import { ReloadRepositoriesUseCase } from '@/frontend/modules/settings/usecases/reloadRepositories.usecase.js';
import { SaveSettingsUseCase } from '@/frontend/modules/settings/usecases/saveSettings.usecase.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';
import { SlaImpactPreview } from '@/frontend/shared/shell/slaImpactPreview.js';
import { RepositoryBuilder } from '@/tests/builders/frontend/repository.builder.js';
import {
  StubProjectSettingsGateway,
  StubRepositoryListGateway,
} from '@/tests/stubs/frontend/settings.stub.js';

const OPEN_API: ProjectSelection = { kind: 'project', path: '/repos/api', status: 'loading' };

function presenter(language: Language = 'en'): SettingsDialogPresenter {
  const translator = new DictionaryTranslator(language, [settingsTranslations]);
  return new SettingsDialogPresenter(translator, new SlaPreviewPresenter(translator));
}

async function opened(gateway: StubProjectSettingsGateway, path = '/repos/api') {
  return new OpenSettingsUseCase(gateway).execute({
    selection: { kind: 'project', path, status: 'loading' },
    repositories: [new RepositoryBuilder().named('api').build()],
  });
}

function editable(opening: SettingsOpening) {
  if (opening.kind !== 'editable')
    throw new Error(`Expected an editable opening, got ${opening.kind}`);
  return opening;
}

describe('edit the project settings', () => {
  it('opens a notice on the overview', async () => {
    const opening = await new OpenSettingsUseCase(new StubProjectSettingsGateway()).execute({
      selection: { kind: 'overview' },
      repositories: [],
    });
    const viewModel = presenter('fr').present({
      kind: 'notice',
      message: presenter('fr').noProjectMessage(),
      isError: false,
      global: DEFAULT_GLOBAL_REVIEW_SETTINGS,
    });

    expect(opening).toEqual({ kind: 'noProject' });
    expect(viewModel).toMatchObject({
      kind: 'notice',
      title: 'Paramètres',
      message: 'Ouvre un projet pour modifier ses réglages.',
      noticeClassName: 'settings-modal__notice',
    });
  });

  it('names the project after its repository, else after its folder', async () => {
    const named = editable(await opened(new StubProjectSettingsGateway()));
    const unnamed = editable(await opened(new StubProjectSettingsGateway(), '/repos/web/'));

    expect(named).toMatchObject({ projectPath: '/repos/api', projectName: 'api' });
    expect(unnamed.projectName).toBe('web');
  });

  it('shows the refusal of the server, or the unreadable config message', async () => {
    const refused = await opened(new StubProjectSettingsGateway({ kind: 'refused', error: null }));
    const unreachable = await opened(new StubProjectSettingsGateway(new Error('Failed to fetch')));

    expect(refused).toEqual({ kind: 'refused', error: null });
    expect(presenter().refusalMessage(null)).toBe('Configuration projet illisible');
    expect(presenter().refusalMessage('Projet introuvable')).toBe('Projet introuvable');
    expect(unreachable).toEqual({ kind: 'unreachable' });
    expect(presenter().openFailedMessage()).toBe('toast.error');
  });

  it('presents the project dialog on the SLA tab with its live preview', async () => {
    const opening = editable(await opened(new StubProjectSettingsGateway()));
    const preview = new PreviewSlaPolicyUseCase(new SlaImpactPreview()).execute({
      targetHours: opening.settings.reviewSlaHours,
      warningPercent: opening.settings.reviewSlaWarningPercent,
      dormantThresholdDays: opening.settings.dormantThresholdDays,
    });

    const viewModel = presenter().present({
      kind: 'project',
      projectName: opening.projectName,
      settings: opening.settings,
      global: DEFAULT_GLOBAL_REVIEW_SETTINGS,
      preview,
    });

    expect(viewModel.kind === 'project' && viewModel.tabs).toEqual([
      expect.objectContaining({
        key: 'sla',
        className: 'settings-modal__tab is-active',
        panelHidden: false,
      }),
      expect.objectContaining({ key: 'project', selected: 'false', panelHidden: true }),
    ]);
    expect(viewModel.kind === 'project' && viewModel.sla.preview).toEqual({
      presets: [
        { hours: '12', label: '12h', className: 'settings-modal__preset' },
        { hours: '24', label: '24h', className: 'settings-modal__preset' },
        { hours: '48', label: '48h', className: 'settings-modal__preset is-active' },
        { hours: '72', label: '72h', className: 'settings-modal__preset' },
        { hours: '120', label: '5d', className: 'settings-modal__preset' },
      ],
      warningOutput: '75% (36h)',
      impact: null,
    });
  });

  it('words the immediate impact by its tone', () => {
    const impact = new SlaImpactPreview();
    impact.provide((draft) => (draft.dormantThresholdDays === 30 ? 0 : 4));
    const preview = new PreviewSlaPolicyUseCase(impact);
    const slaPresenter = new SlaPreviewPresenter(
      new DictionaryTranslator('fr', [settingsTranslations]),
    );
    const present = (dormantThresholdDays: string) =>
      slaPresenter.present(
        preview.execute({ targetHours: '24', warningPercent: '50', dormantThresholdDays }),
      ).impact;

    expect(present('30')).toEqual({
      label: '0 PR hors SLA',
      className: 'settings-modal__impact-value mono is-ok',
    });
    expect(present('45')).toEqual({
      label: '4 PR hors SLA',
      className: 'settings-modal__impact-value mono is-breach',
    });
  });

  it('offers the provider models, the configured accepted model first', () => {
    const options = presenter().modelOptions('anthropic', 'sonnet');
    const forOpenAi = presenter().modelOptions('openai', null);
    const unknownProvider = presenter().modelOptions('mistral', 'x');

    expect(options.map((option) => `${option.value}${option.selected ? '*' : ''}`)).toEqual([
      'sonnet*',
      'sonnet-4',
      'opus-4',
      'haiku-4-5',
    ]);
    expect(forOpenAi.find((option) => option.selected)?.value).toBe('gpt-5');
    expect(unknownProvider.find((option) => option.selected)?.value).toBe('sonnet-4');
  });

  it('keeps the legacy default model in step with the chosen model', () => {
    const selected = (model: string) =>
      presenter()
        .defaultModelOptions(model)
        .find((option) => option.selected)?.value;

    expect([selected('opus-4'), selected('haiku-4-5'), selected('gpt-5')]).toEqual([
      'opus',
      'haiku',
      'sonnet',
    ]);
  });

  it('refuses an invalid form before any request, in French', async () => {
    const gateway = new StubProjectSettingsGateway();

    const save = await new SaveSettingsUseCase(gateway).execute({
      projectPath: '/repos/api',
      values: { maxConcurrentReviews: '0' },
    });

    expect(save).toEqual({ kind: 'invalid', problem: 'maxConcurrentOutOfRange' });
    expect(presenter().saveProblemMessage('maxConcurrentOutOfRange')).toBe(
      'La valeur doit être comprise entre 1 et 10',
    );
    expect(gateway.patches).toEqual([]);
  });

  it('patches the project config and answers the saved config', async () => {
    const gateway = new StubProjectSettingsGateway();

    const save = await new SaveSettingsUseCase(gateway).execute({
      projectPath: '/repos/api',
      values: { maxConcurrentReviews: '2', reviewSlaHours: '48' },
    });

    expect(save).toEqual({ kind: 'saved', rawConfig: { reviewSlaHours: 48 } });
    expect(gateway.patches[0]).toMatchObject({
      projectPath: '/repos/api',
      patch: { maxConcurrentReviews: 2, reviewSlaHours: 48 },
    });
  });

  it('reports a refused or failed save', async () => {
    const refused = await new SaveSettingsUseCase(
      new StubProjectSettingsGateway(undefined, { kind: 'refused', error: null }),
    ).execute({ projectPath: '/repos/api', values: { maxConcurrentReviews: '2' } });
    const failed = await new SaveSettingsUseCase(
      new StubProjectSettingsGateway(undefined, new Error('Failed to fetch')),
    ).execute({ projectPath: '/repos/api', values: { maxConcurrentReviews: '2' } });

    expect(refused).toEqual({ kind: 'refused', error: null });
    expect(failed).toEqual({ kind: 'unreachable' });
    expect(presenter('fr').saveRefusalMessage(null)).toBe('Échec de la sauvegarde');
  });

  it('reloads the repositories, none when unreachable', async () => {
    const api = new RepositoryBuilder().build();

    expect(
      await new ReloadRepositoriesUseCase(new StubRepositoryListGateway([api])).execute(),
    ).toEqual([api]);
    expect(
      await new ReloadRepositoriesUseCase(
        new StubRepositoryListGateway(new Error('Failed to fetch')),
      ).execute(),
    ).toEqual([]);
  });

  it('opens a loading project too', async () => {
    const opening = await new OpenSettingsUseCase(new StubProjectSettingsGateway()).execute({
      selection: OPEN_API,
      repositories: [],
    });

    expect(opening.kind).toBe('editable');
  });
});
