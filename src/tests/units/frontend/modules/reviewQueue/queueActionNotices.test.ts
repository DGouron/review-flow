import { QueueNoticePresenter } from '@/frontend/modules/reviewQueue/interface-adapters/presenters/queueNotice.presenter.js';
import { reviewQueueTranslations } from '@/frontend/modules/reviewQueue/reviewQueue.translations.js';
import { CancelReviewUseCase } from '@/frontend/modules/reviewQueue/usecases/cancelReview.usecase.js';
import { CloseDormantMergeRequestsUseCase } from '@/frontend/modules/reviewQueue/usecases/closeDormantMergeRequests.usecase.js';
import { ConfirmPendingReviewUseCase } from '@/frontend/modules/reviewQueue/usecases/confirmPendingReview.usecase.js';
import { DeleteReviewFileUseCase } from '@/frontend/modules/reviewQueue/usecases/deleteReviewFile.usecase.js';
import { DismissPendingReviewUseCase } from '@/frontend/modules/reviewQueue/usecases/dismissPendingReview.usecase.js';
import { ForceLaunchReviewUseCase } from '@/frontend/modules/reviewQueue/usecases/forceLaunchReview.usecase.js';
import { LoadPendingReviewsUseCase } from '@/frontend/modules/reviewQueue/usecases/loadPendingReviews.usecase.js';
import { LoadReviewFilesUseCase } from '@/frontend/modules/reviewQueue/usecases/loadReviewFiles.usecase.js';
import { LoadTrackingUseCase } from '@/frontend/modules/reviewQueue/usecases/loadTracking.usecase.js';
import { MarkAsMergedUseCase } from '@/frontend/modules/reviewQueue/usecases/markAsMerged.usecase.js';
import { NudgeAuthorsUseCase } from '@/frontend/modules/reviewQueue/usecases/nudgeAuthors.usecase.js';
import { ParkMergeRequestsUseCase } from '@/frontend/modules/reviewQueue/usecases/parkMergeRequests.usecase.js';
import { ReadReviewFileUseCase } from '@/frontend/modules/reviewQueue/usecases/readReviewFile.usecase.js';
import { RequestFollowupUseCase } from '@/frontend/modules/reviewQueue/usecases/requestFollowup.usecase.js';
import { SyncThreadsUseCase } from '@/frontend/modules/reviewQueue/usecases/syncThreads.usecase.js';
import { UnparkMergeRequestsUseCase } from '@/frontend/modules/reviewQueue/usecases/unparkMergeRequests.usecase.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import {
  StubMergeRequestTrackingGateway,
  StubPendingReviewsGateway,
  StubReviewCancellationGateway,
  StubReviewFilesGateway,
  UNREACHABLE_SERVER,
} from '@/tests/stubs/frontend/reviewQueueGateways.stub.js';

const target = { projectPath: '/repos/api', mrId: 'mr-1' };
const batch = { projectPath: '/repos/api', mrIds: ['mr-1'] };

function notices(language: Language = 'en') {
  return new QueueNoticePresenter(new DictionaryTranslator(language, [reviewQueueTranslations]));
}

describe('queue action notices', () => {
  it('follow-up: toasts the request, alerts the refusal with its error, alerts an unreachable server', async () => {
    const gateway = new StubMergeRequestTrackingGateway();
    const followup = new RequestFollowupUseCase(gateway);

    expect(notices().present(await followup.execute(target))).toEqual([
      { channel: 'toast', message: 'Follow-up requested for !12', tone: 'info', undoLabel: null },
    ]);
    gateway.followup = { success: false, error: null, mrNumber: null };
    expect(notices().present(await followup.execute(target))).toEqual([
      { channel: 'alert', message: 'Error triggering followup: undefined' },
    ]);
    gateway.unreachable();
    expect(notices('fr').present(await followup.execute(target))).toEqual([
      { channel: 'alert', message: 'Erreur lors du déclenchement du followup' },
    ]);
  });

  it('nudge: toasts the posted reminders and the failures', async () => {
    const gateway = new StubMergeRequestTrackingGateway();
    const nudge = new NudgeAuthorsUseCase(gateway);
    gateway.batch = { success: true, doneIds: ['a', 'b'], failedCount: 1, error: null };

    expect(
      notices()
        .present(await nudge.execute({ ...batch, language: 'en' }))
        .map((notice) => notice.message),
    ).toEqual(['Reminder posted on 2 pull request(s)', 'The reminder could not be posted']);
    gateway.unreachable();
    expect(notices().present(await nudge.execute({ ...batch, language: 'en' }))).toHaveLength(1);
  });

  it('park and unpark: offer the undo on park, report the failures', async () => {
    const gateway = new StubMergeRequestTrackingGateway();

    expect(notices().present(await new ParkMergeRequestsUseCase(gateway).execute(batch))).toEqual([
      {
        channel: 'toast',
        message: '1 pull request(s) parked locally',
        tone: 'success',
        undoLabel: 'Undo',
      },
    ]);
    expect(
      notices('fr').present(await new UnparkMergeRequestsUseCase(gateway).execute(batch))[0],
    ).toMatchObject({
      message: '1 PR réactivée(s) dans la file',
    });
    gateway.batch = { success: true, doneIds: [], failedCount: 0, error: null };
    expect(await new ParkMergeRequestsUseCase(gateway).execute(batch)).toEqual({
      kind: 'parkFailed',
    });
    expect(await new UnparkMergeRequestsUseCase(gateway).execute(batch)).toEqual({
      kind: 'unparkFailed',
    });
    gateway.unreachable();
    expect(await new ParkMergeRequestsUseCase(gateway).execute(batch)).toEqual({
      kind: 'parkFailed',
    });
    expect(await new UnparkMergeRequestsUseCase(gateway).execute(batch)).toEqual({
      kind: 'unparkFailed',
    });
  });

  it('sync: needs a project, reports a refusal with its error', async () => {
    const gateway = new StubMergeRequestTrackingGateway();
    const sync = new SyncThreadsUseCase(gateway);

    expect(notices().present(await sync.execute(null))[0]).toMatchObject({
      message: 'Load a project first',
      tone: 'error',
    });
    expect(notices().present(await sync.execute('/repos/api'))).toEqual([]);
    gateway.action = { success: false, error: 'rate limited' };
    expect(notices().present(await sync.execute('/repos/api'))[0]).toMatchObject({
      message: 'Error syncing threads: rate limited',
    });
    gateway.unreachable();
    expect(notices().present(await sync.execute('/repos/api'))[0]).toMatchObject({
      message: 'Error syncing threads',
    });
  });

  it('cancel: reports a cancelled, already completed or refused review', async () => {
    const gateway = new StubReviewCancellationGateway();
    const cancel = new CancelReviewUseCase(gateway);
    const jobTarget = { jobId: 'job-1', projectPath: null };

    expect(notices().present(await cancel.execute(jobTarget))[0]).toMatchObject({
      message: 'Review cancelled',
      tone: 'success',
    });
    gateway.answer = { kind: 'already-completed' };
    expect(notices().present(await cancel.execute(jobTarget))[0]).toMatchObject({ tone: 'info' });
    gateway.answer = { kind: 'refused', error: 'Job not found' };
    expect(notices().present(await cancel.execute(jobTarget))[0]).toMatchObject({
      message: 'Job not found',
    });
    gateway.answer = UNREACHABLE_SERVER;
    expect(notices().present(await cancel.execute(jobTarget))[0]).toMatchObject({
      message: 'Error cancelling review',
    });
  });

  it('mark as merged and force launch: report success, the server error or the legacy fallback', async () => {
    const gateway = new StubMergeRequestTrackingGateway();
    const markAsMerged = new MarkAsMergedUseCase(gateway);
    const force = new ForceLaunchReviewUseCase(gateway);

    expect(
      notices().present(await markAsMerged.execute({ mrId: 'mr-1', projectPath: null }))[0],
    ).toMatchObject({
      message: 'MR marked as merged',
    });
    expect(notices().present(await force.execute(target))[0]).toMatchObject({
      message: 'Review launched despite the size budget',
    });
    gateway.action = { success: false, error: 'Budget locked' };
    expect(notices().present(await force.execute(target))[0]).toMatchObject({
      message: 'Budget locked',
    });
    gateway.unreachable();
    expect(
      notices().present(await markAsMerged.execute({ mrId: 'mr-1', projectPath: null }))[0],
    ).toMatchObject({
      message: 'Error marking as merged',
    });
    expect(notices().present(await force.execute(target))[0]).toMatchObject({
      message: 'The review could not be force-launched',
    });
  });

  it('pending reviews: confirm or dismiss, with the server message or the French fallback', async () => {
    const gateway = new StubPendingReviewsGateway();
    const confirm = new ConfirmPendingReviewUseCase(gateway);
    const dismiss = new DismissPendingReviewUseCase(gateway);

    expect(notices().present(await confirm.execute('p-1'))[0]).toMatchObject({
      message: 'Review confirmée',
      tone: 'info',
    });
    expect(notices().present(await dismiss.execute('p-1'))[0]).toMatchObject({
      message: 'Review ignorée',
    });
    gateway.answer = { ok: false, message: 'Déjà lancée' };
    expect(notices().present(await confirm.execute('p-1'))[0]).toMatchObject({
      message: 'Déjà lancée',
      tone: 'error',
    });
    gateway.answer = UNREACHABLE_SERVER;
    expect(notices().present(await confirm.execute('p-1'))[0]).toMatchObject({
      message: 'Erreur lors de la confirmation',
    });
    expect(notices().present(await dismiss.execute('p-1'))[0]).toMatchObject({
      message: 'Erreur lors du rejet',
    });
  });

  it('dormant close: refuses a blank comment, reports closed and failed pull requests', async () => {
    const gateway = new StubMergeRequestTrackingGateway();
    const close = new CloseDormantMergeRequestsUseCase(gateway);

    expect(await close.execute({ ...batch, comment: '  ' })).toEqual({ kind: 'invalidComment' });
    gateway.batch = { success: false, doneIds: ['a'], failedCount: 1, error: null };
    const result = await close.execute({ ...batch, comment: 'Bye' });
    expect(
      result.kind === 'done'
        ? notices()
            .present(result.outcome)
            .map((notice) => notice.message)
        : [],
    ).toEqual([
      '1 pull request(s) closed on the platform',
      'Impossible de fermer certaines pull requests sur la plateforme',
    ]);
    gateway.unreachable();
    expect(await close.execute({ ...batch, comment: 'Bye' })).toEqual({
      kind: 'done',
      outcome: { kind: 'dormantCloseUnreachable' },
    });
  });

  it('review files: alert a refused or failed deletion, read nothing when unreachable', async () => {
    const gateway = new StubReviewFilesGateway();

    expect(notices().present(await new DeleteReviewFileUseCase(gateway).execute('a.md'))).toEqual(
      [],
    );
    gateway.deletion = { success: false, error: 'locked' };
    expect(notices().present(await new DeleteReviewFileUseCase(gateway).execute('a.md'))).toEqual([
      { channel: 'alert', message: 'Error deleting review: locked' },
    ]);
    gateway.deletion = UNREACHABLE_SERVER;
    gateway.content = UNREACHABLE_SERVER;
    gateway.files = UNREACHABLE_SERVER;
    expect(notices().present(await new DeleteReviewFileUseCase(gateway).execute('a.md'))).toEqual([
      { channel: 'alert', message: 'Error deleting review' },
    ]);
    expect(await new ReadReviewFileUseCase(gateway).execute('a.md')).toBeNull();
    expect(await new LoadReviewFilesUseCase(gateway).execute(null)).toBeNull();
  });

  it('loads: nothing tracked without a project, keep the previous data when unreachable', async () => {
    const tracking = new StubMergeRequestTrackingGateway().unreachable();
    const pending = new StubPendingReviewsGateway();
    pending.pendingReviews = UNREACHABLE_SERVER;

    expect((await new LoadTrackingUseCase(tracking).execute(null))?.pendingFix).toEqual([]);
    expect(await new LoadTrackingUseCase(tracking).execute('/repos/api')).toBeNull();
    expect(await new LoadPendingReviewsUseCase(pending).execute()).toBeNull();
  });
});
