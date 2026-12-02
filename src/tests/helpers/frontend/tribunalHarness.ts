import type {
  TribunalCrossViewPorts,
  TribunalEnvironment,
  TribunalShellPorts,
} from '@/frontend/modules/tribunal/interface-adapters/controllers/tribunal.controller.js';
import { tribunalTranslations } from '@/frontend/modules/tribunal/tribunal.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import type { ShellViewName } from '@/frontend/shared/shell/navigation.js';
import { IntentChannel, ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import type { ProjectSelection } from '@/frontend/shared/shell/projectSelection.js';
import type { OpenTribunalRequest } from '@/frontend/shared/shell/viewSlot.js';
import { ProjectConfigBuilder } from '@/tests/builders/frontend/projectConfig.builder.js';
import { FakeAnimationFrames } from '@/tests/stubs/frontend/fakeAnimationFrames.stub.js';
import { FakeViewRoot } from '@/tests/stubs/frontend/fakeViewRoot.stub.js';
import { ManualScheduler } from '@/tests/stubs/frontend/manualScheduler.stub.js';
import type { FakeImage } from '@/tests/stubs/frontend/recordingPaintCanvas.stub.js';
import {
  FakeImageLoader,
  FakeInteractiveCanvas,
} from '@/tests/stubs/frontend/recordingPaintCanvas.stub.js';
import { CountingIconRenderer } from '@/tests/stubs/frontend/shellPorts.stub.js';
import { FakeNavigation, RecordingNavigationBadges } from '@/tests/stubs/frontend/tribunal.stub.js';

export const PROJECT_PATH = '/repos/api';

export function openedProject(path = PROJECT_PATH): ProjectSelection {
  return {
    kind: 'project',
    path,
    status: 'loaded',
    origin: 'opened',
    config: new ProjectConfigBuilder().onGitlab().build(),
  };
}

export class RecordingCrossView implements TribunalCrossViewPorts {
  readonly openedDetails: string[] = [];
  settingsOpened = 0;

  openMergeRequestDetail(mergeRequestId: string): void {
    this.openedDetails.push(mergeRequestId);
  }

  openProjectSettings(): void {
    this.settingsOpened += 1;
  }
}

/** The page around the Tribunal section: shell ports, clock, frames, canvas found after a render. */
export class TribunalPage implements TribunalEnvironment<FakeImage> {
  readonly root = new FakeViewRoot();
  readonly scheduler = new ManualScheduler();
  readonly animationFrames = new FakeAnimationFrames();
  readonly images = new FakeImageLoader();
  readonly translator: DictionaryTranslator;
  readonly language: ObservableValue<Language>;
  readonly projectSelection = new ObservableValue<ProjectSelection>({ kind: 'overview' });
  readonly navigation: FakeNavigation;
  readonly navigationBadges = new RecordingNavigationBadges();
  readonly icons = new CountingIconRenderer();
  readonly openTribunalRequests = new IntentChannel<OpenTribunalRequest>();
  readonly crossView = new RecordingCrossView();
  readonly canvases: FakeInteractiveCanvas[] = [];
  prefersReducedMotion = false;

  constructor(options: { language?: Language; view?: ShellViewName } = {}) {
    const language = options.language ?? 'en';
    this.translator = new DictionaryTranslator(language, [tribunalTranslations]);
    this.language = new ObservableValue(language);
    this.navigation = new FakeNavigation(options.view ?? 'queue');
  }

  shell(): TribunalShellPorts {
    return {
      language: this.language,
      projectSelection: this.projectSelection,
      navigation: this.navigation,
      navigationBadges: this.navigationBadges,
      icons: this.icons,
      openTribunalRequests: this.openTribunalRequests,
    };
  }

  reducedMotion(): boolean {
    return this.prefersReducedMotion;
  }

  findCanvas(): FakeInteractiveCanvas | null {
    if (!this.root.innerHTML.includes('id="tribunal-canvas"')) return null;
    const canvas = new FakeInteractiveCanvas();
    this.canvases.push(canvas);
    return canvas;
  }

  lastCanvas(): FakeInteractiveCanvas | null {
    return this.canvases.at(-1) ?? null;
  }

  switchLanguage(language: Language): void {
    this.translator.setLanguage(language);
    this.language.set(language);
  }

  chooseHearing(jobId: string): void {
    const select = { dataset: { action: 'tribunal-select-pr' }, value: jobId };
    this.root.dispatch('change', { closest: () => select });
  }
}
