import { avatarStateOf } from '@/frontend/modules/setupWizard/entities/avatarState.js';
import type { StepProgress } from '@/frontend/modules/setupWizard/entities/setupProgress.js';
import {
  bannersOf,
  firstResumeOf,
  stepProgressOf,
  stepToAnnounce,
} from '@/frontend/modules/setupWizard/entities/setupProgress.js';
import type {
  BannerEvent,
  ResumeEvent,
  SetupRunEvent,
  StepStatus,
} from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import type { SetupWizardSnapshot } from '@/frontend/modules/setupWizard/entities/setupWizardSession.js';
import type { SetupAnswerFormPresenter } from '@/frontend/modules/setupWizard/interface-adapters/presenters/setupAnswerForm.presenter.js';
import type {
  AnswerFormViewModel,
  AvatarViewModel,
  BannerViewModel,
  SetupWizardViewModel,
  StepRowViewModel,
} from '@/frontend/modules/setupWizard/interface-adapters/viewModels/setupWizard.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

type PageNoticesViewModel = Pick<
  SetupWizardViewModel,
  | 'boot'
  | 'reducedMotion'
  | 'heading'
  | 'disconnectHidden'
  | 'readOnlyNotice'
  | 'readOnlyHidden'
  | 'relaunchHidden'
  | 'relaunchDisabled'
>;

function statusLabelOf(status: StepStatus): string {
  return status.replaceAll('_', ' ').toUpperCase();
}

export class SetupWizardPresenter implements Presenter<SetupWizardSnapshot, SetupWizardViewModel> {
  constructor(
    private readonly translator: Translator,
    private readonly answerFormPresenter: SetupAnswerFormPresenter,
  ) {}

  present(snapshot: SetupWizardSnapshot): SetupWizardViewModel {
    const rows = stepProgressOf(snapshot.events);
    const form = snapshot.prompt
      ? this.answerFormPresenter.present({
          prompt: snapshot.prompt,
          feedback: snapshot.answerFeedback,
        })
      : null;
    const showsAvatar = snapshot.display === 'avatar';
    const announced = stepToAnnounce(rows);
    return {
      ...this.presentNotices(snapshot),
      banners: bannersOf(snapshot.events).map((banner) => this.presentBanner(banner)),
      stepsHidden: showsAvatar,
      steps: showsAvatar ? [] : rows.map((row) => this.presentRow(row, form)),
      avatarHidden: !showsAvatar,
      avatar: showsAvatar ? this.presentAvatar(snapshot.events, form) : null,
      announcement: announced ? this.announce(announced) : null,
    };
  }

  private presentNotices(snapshot: SetupWizardSnapshot): PageNoticesViewModel {
    const observed = snapshot.run?.ownership === 'observer';
    const resume = firstResumeOf(snapshot.events);
    return {
      boot: snapshot.run === null ? 'pending' : 'ready',
      reducedMotion: snapshot.reducedMotion,
      heading: resume ? this.resumeText(resume) : null,
      disconnectHidden: !snapshot.disconnected,
      readOnlyNotice: observed ? this.translator.translate('setupWizard.readOnly') : null,
      readOnlyHidden: !observed,
      relaunchHidden: !(snapshot.disconnected || observed),
      relaunchDisabled: snapshot.relaunchRequested,
    };
  }

  private presentRow(row: StepProgress, form: AnswerFormViewModel | null): StepRowViewModel {
    return {
      stepId: row.id,
      status: row.status,
      statusModifier: row.status.replaceAll('_', '-'),
      label: `// ${this.stepLabel(row).toUpperCase()}`,
      statusLabel: statusLabelOf(row.status),
      message: row.message,
      remediation: row.remediation,
      form: form?.stepId === row.id ? form : null,
    };
  }

  private presentBanner(banner: BannerEvent): BannerViewModel {
    switch (banner.step) {
      case 'resume':
        return { kind: 'resume', text: this.resumeText(banner) };
      case 'done':
        return { kind: 'done', text: this.translator.translate('setupWizard.banner.done') };
      case 'instructions':
        return {
          kind: 'instructions',
          title: this.translator.translate('setupWizard.banner.instructions'),
          lines: banner.lines,
        };
      case 'warning':
        return {
          kind: 'warning',
          title: this.translator.translate('setupWizard.banner.warning'),
          message: banner.message,
        };
    }
  }

  private presentAvatar(
    events: readonly SetupRunEvent[],
    form: AnswerFormViewModel | null,
  ): AvatarViewModel {
    const state = avatarStateOf(events);
    return {
      state,
      statusLabel: this.translator.translate('setupWizard.avatar.status', {
        state: state.toUpperCase(),
      }),
      form,
    };
  }

  private resumeText(resume: ResumeEvent): string {
    return this.translator.translate('setupWizard.resume', {
      position: resume.position,
      total: resume.total,
    });
  }

  private stepLabel(row: StepProgress): string {
    return this.translator.translate(`setupWizard.step.${row.id}`);
  }

  private announce(row: StepProgress): string {
    return this.translator.translate('setupWizard.announcement', {
      position: row.position,
      total: row.total,
      status: statusLabelOf(row.status).toLowerCase(),
      label: this.stepLabel(row),
    });
  }
}
