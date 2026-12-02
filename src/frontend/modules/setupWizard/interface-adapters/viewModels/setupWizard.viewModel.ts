import type { AvatarState } from '@/frontend/modules/setupWizard/entities/avatarState.js';

export type AnswerControlViewModel =
  | {
      readonly kind: 'text';
      readonly placeholder: string | null;
      readonly value: string | null;
      readonly ariaLabel: string;
      readonly submitLabel: string;
    }
  | { readonly kind: 'confirm'; readonly confirmLabel: string; readonly cancelLabel: string }
  | {
      readonly kind: 'choice';
      readonly options: ReadonlyArray<{ readonly label: string; readonly value: string }>;
    }
  | {
      readonly kind: 'multiSelect';
      readonly options: ReadonlyArray<{
        readonly label: string;
        readonly value: string;
        readonly checked: boolean;
      }>;
      readonly submitLabel: string;
    };

export type AnswerFormViewModel = {
  readonly stepId: string;
  readonly kind: string;
  readonly label: string;
  readonly control: AnswerControlViewModel;
  readonly error: string;
  readonly errorHidden: boolean;
};

export type StepRowViewModel = {
  readonly stepId: string;
  readonly status: string;
  readonly statusModifier: string;
  readonly label: string;
  readonly statusLabel: string;
  readonly message: string | null;
  readonly remediation: string | null;
  readonly form: AnswerFormViewModel | null;
};

export type BannerViewModel =
  | { readonly kind: 'resume' | 'done'; readonly text: string }
  | { readonly kind: 'instructions'; readonly title: string; readonly lines: readonly string[] }
  | { readonly kind: 'warning'; readonly title: string; readonly message: string };

export type AvatarViewModel = {
  readonly state: AvatarState;
  readonly statusLabel: string;
  readonly form: AnswerFormViewModel | null;
};

/** Every region of the setup page; `null` texts leave the region as it is. */
export type SetupWizardViewModel = {
  readonly boot: 'pending' | 'ready';
  readonly reducedMotion: boolean;
  readonly heading: string | null;
  readonly banners: readonly BannerViewModel[];
  readonly disconnectHidden: boolean;
  readonly readOnlyNotice: string | null;
  readonly readOnlyHidden: boolean;
  readonly relaunchHidden: boolean;
  readonly relaunchDisabled: boolean;
  readonly stepsHidden: boolean;
  readonly steps: readonly StepRowViewModel[];
  readonly avatarHidden: boolean;
  readonly avatar: AvatarViewModel | null;
  readonly announcement: string | null;
};
