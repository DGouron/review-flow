export type ConfirmModalLabelsViewModel = {
  readonly cancelMessage: string;
  readonly cancelBack: string;
  readonly cancelConfirm: string;
  readonly markMergedMessage: string;
  readonly markMergedBack: string;
  readonly markMergedConfirm: string;
};

export type DormantCloseModalViewModel = {
  readonly title: string;
  readonly authorLabel: string;
  readonly author: string;
  readonly countLabel: string;
  readonly count: string;
  readonly repositoryLabel: string;
  readonly repository: string;
  readonly branchNote: string;
  readonly commentLabel: string;
  readonly comment: string;
  readonly error: string;
  readonly cancelLabel: string;
  readonly submitLabel: string;
  readonly isClosing: boolean;
};
