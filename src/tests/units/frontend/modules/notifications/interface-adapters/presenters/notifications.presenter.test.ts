import { ReviewNotificationPresenter } from '@/frontend/modules/notifications/interface-adapters/presenters/reviewNotification.presenter.js';
import { ToastPresenter } from '@/frontend/modules/notifications/interface-adapters/presenters/toast.presenter.js';
import { toastView } from '@/frontend/modules/notifications/interface-adapters/views/toast.view.js';
import { notificationsTranslations } from '@/frontend/modules/notifications/notifications.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { NotifiedReviewBuilder } from '@/tests/builders/frontend/notifiedReview.builder.js';

function presenter(language: Language = 'en') {
  return new ReviewNotificationPresenter(
    new DictionaryTranslator(language, [notificationsTranslations]),
  );
}

describe('ReviewNotificationPresenter', () => {
  it('words the toast and the desktop notification of a started GitLab review', () => {
    const viewModel = presenter().present({
      kind: 'reviewStarted',
      review: new NotifiedReviewBuilder().byAuthor('Lucas Morel').withSize(120, 30, 6).build(),
    });

    expect(viewModel.toastMessage).toBe('Review started for !42');
    expect(viewModel.toastTone).toBe('info');
    expect(viewModel.desktop.title).toBe('🔍 Review · Lucas Morel · !42');
    expect(viewModel.desktop.body).toBe(
      'feat(api): add rate limiting\n🚀 +120/-30 · 6 files · api',
    );
    expect(viewModel.desktop.tag).toBe('reviewflow-reviewStarted-42');
    expect(viewModel.desktop.url).toBe('https://gitlab.example.com/acme/api/-/merge_requests/42');
    expect(viewModel.desktop.iconUrl).toContain('data:image/svg+xml;utf8,');
    expect(decodeURIComponent(viewModel.desktop.iconUrl)).toContain('>GL</text>');
  });

  it('uses the GitHub prefix and icon, without author nor size', () => {
    const viewModel = presenter().present({
      kind: 'reviewFailed',
      review: new NotifiedReviewBuilder().onGithub(7).build(),
    });

    expect(viewModel.toastTone).toBe('error');
    expect(viewModel.desktop.title).toBe('❌ Review failed · #7');
    expect(viewModel.desktop.body).toBe('feat(api): add rate limiting\napi');
    expect(decodeURIComponent(viewModel.desktop.iconUrl)).toContain('>GH</text>');
  });

  it('falls back to ? without merge request number, in french', () => {
    const viewModel = presenter('fr').present({
      kind: 'followupCompleted',
      review: new NotifiedReviewBuilder()
        .withoutMergeRequestNumber()
        .withSize(null, null, 2)
        .build(),
    });

    expect(viewModel.toastMessage).toBe('Follow-up terminé pour !?');
    expect(viewModel.toastTone).toBe('success');
    expect(viewModel.desktop.title).toBe('✅ Follow-up terminé · !?');
    expect(viewModel.desktop.body).toContain('🪶 2 files · api');
  });
});

describe('ToastPresenter and toastView', () => {
  it('renders an error toast with its action like the legacy one', () => {
    const viewModel = new ToastPresenter().present({
      message: 'Budget <exceeded>',
      tone: 'error',
      options: { durationMilliseconds: 6000, action: { label: 'Undo', run: () => {} } },
    });

    expect(toastView(viewModel).toString()).toBe(
      '<div class="shell-toast shell-toast--error" role="alert" style="--toast-duration: 6000ms;"><i data-lucide="alert-circle" class="shell-toast-icon"></i><span>Budget &lt;exceeded&gt;</span><button type="button" class="shell-toast-action" data-action="toast-action">Undo</button><span class="shell-toast-progress"></span></div>',
    );
  });

  it('renders a 3.2 s status toast without action', () => {
    const viewModel = new ToastPresenter().present({
      message: 'Saved',
      tone: 'success',
      options: {},
    });

    expect(viewModel).toEqual({
      className: 'shell-toast',
      role: 'status',
      durationMilliseconds: 3200,
      iconName: 'check',
      message: 'Saved',
      actionLabel: null,
    });
    expect(toastView(viewModel).toString()).not.toContain('shell-toast-action');
  });
});
