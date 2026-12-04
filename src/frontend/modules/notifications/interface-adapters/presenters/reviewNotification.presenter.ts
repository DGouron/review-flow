import type {
  NotifiedReview,
  ReviewNotification,
  ReviewNotificationKind,
  SizeCategory,
} from '@/frontend/modules/notifications/entities/reviewNotification.js';
import { sizeCategory } from '@/frontend/modules/notifications/entities/reviewNotification.js';
import type { ReviewNotificationViewModel } from '@/frontend/modules/notifications/interface-adapters/viewModels/notifications.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import type { NotificationTone } from '@/frontend/shared/shell/activityPorts.js';

const EMOJI_BY_KIND: Readonly<Record<ReviewNotificationKind, string>> = {
  reviewStarted: '🔍',
  followupStarted: '🔁',
  reviewCompleted: '✅',
  followupCompleted: '✅',
  reviewFailed: '❌',
};

const TONE_BY_KIND: Readonly<Record<ReviewNotificationKind, NotificationTone>> = {
  reviewStarted: 'info',
  followupStarted: 'info',
  reviewCompleted: 'success',
  followupCompleted: 'success',
  reviewFailed: 'error',
};

const SIZE_EMOJI: Readonly<Record<SizeCategory, string>> = { small: '🪶', medium: '🚀', big: '🐘' };

function platformIconUrl(label: string, hexColor: string): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">` +
    `<rect width="64" height="64" rx="12" fill="#${hexColor}"/>` +
    `<text x="32" y="42" font-size="28" text-anchor="middle" fill="white" ` +
    `font-family="-apple-system,BlinkMacSystemFont,Segoe UI,sans-serif" font-weight="700">${label}</text>` +
    '</svg>';
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const PLATFORM_ICON_URLS = {
  gitlab: platformIconUrl('GL', 'FC6D26'),
  github: platformIconUrl('GH', '181717'),
};

function sizeLine(review: NotifiedReview): string | null {
  const { size } = review;
  if (!size || (size.additions === null && size.deletions === null && size.filesChanged === null)) {
    return null;
  }
  const parts = [
    ...(size.additions !== null && size.deletions !== null
      ? [`+${size.additions}/-${size.deletions}`]
      : []),
    ...(size.filesChanged !== null ? [`${size.filesChanged} files`] : []),
  ];
  return `${SIZE_EMOJI[sizeCategory(size)]} ${parts.join(' · ')}`;
}

function desktopBody(review: NotifiedReview): string {
  const secondLine = [sizeLine(review), review.projectShortName].filter(
    (part): part is string => part !== null,
  );
  return [
    ...(review.title.length > 0 ? [review.title] : []),
    ...(secondLine.length > 0 ? [secondLine.join(' · ')] : []),
  ].join('\n');
}

/** Legacy `mapNotificationToToast` + `getDesktopNotificationPayload`. */
export class ReviewNotificationPresenter implements Presenter<
  ReviewNotification,
  ReviewNotificationViewModel
> {
  constructor(private readonly translator: Translator) {}

  present(notification: ReviewNotification): ReviewNotificationViewModel {
    const { kind, review } = notification;
    const mrNumber = review.mrNumber === null ? '?' : String(review.mrNumber);
    const label = `${EMOJI_BY_KIND[kind]} ${this.translator.translate(`notifications.desktop.${kind}`)}`;
    const reference = `${review.platform === 'github' ? '#' : '!'}${mrNumber}`;
    return {
      toastMessage: this.translator.translate(`notifications.toast.${kind}`, { mrNumber }),
      toastTone: TONE_BY_KIND[kind],
      desktop: {
        title: [label, review.authorName, reference].filter((part) => part !== null).join(' · '),
        body: desktopBody(review),
        tag: `reviewflow-${kind}-${mrNumber}`,
        iconUrl: PLATFORM_ICON_URLS[review.platform],
        url: review.mrUrl,
      },
    };
  }
}
