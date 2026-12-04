import type { BrowserStorage } from '@/frontend/shared/foundation/browserStorage.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { RealtimeClient } from '@/frontend/shared/foundation/realtimeClient.js';
import type { Scheduler } from '@/frontend/shared/foundation/scheduler.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import type { TranslationDictionary } from '@/frontend/shared/foundation/translator.js';
import type {
  LoadingTracker,
  Notifier,
  ReviewJobsFeed,
  SessionActivity,
} from '@/frontend/shared/shell/activityPorts.js';
import type { ClipboardWriter, IconRenderer } from '@/frontend/shared/shell/browserPorts.js';
import type { ExplainingPullRequestsPort } from '@/frontend/shared/shell/explainingPullRequests.js';
import type { LanguagePort } from '@/frontend/shared/shell/languageSwitch.js';
import type { NavigationBadgesPort, NavigationPort } from '@/frontend/shared/shell/navigation.js';
import type { IntentChannel, ReadableValue } from '@/frontend/shared/shell/observableValue.js';
import type {
  ProjectSelectionPort,
  RepositoriesPort,
} from '@/frontend/shared/shell/projectSelection.js';
import type { PullRequestDetailRequest } from '@/frontend/shared/shell/pullRequestDetail.js';
import type { ReviewQueueCommand } from '@/frontend/shared/shell/reviewQueueCommand.js';
import type { ReviewQueueRowsPort } from '@/frontend/shared/shell/reviewQueueRows.js';
import type { SlaImpactPreview } from '@/frontend/shared/shell/slaImpactPreview.js';
import type { WorktreeHealthPort } from '@/frontend/shared/shell/worktreeHealth.js';

/** Queue → tribunal (legacy `openTribunalForPr`): the tribunal lot shows its view on that hearing. */
export type OpenTribunalRequest = {
  readonly jobId: string | null;
  readonly mrNumber: number | null;
};

/** Team / developer sheet → queue (legacy `showMemberQueue`, `filter-member-sla`, `jump-*`). */
export type FocusReviewQueueRequest = {
  readonly author: string | null;
  readonly lane: string | null;
  readonly slaBreachOnly: boolean;
  /** Queue search text (legacy `jump-scope`); `null` leaves the search as it is. */
  readonly search: string | null;
};

/** Worktrees → review queue (legacy `purgeOldReports` → `fetchReviewFiles`): the queue reloads its review files. */
export type ReviewFilesChange = {
  readonly cause: 'reportsPurged';
};

/** Tribunal → PR detail (legacy `open-history` → `openMrSheet`): lot 249 opens `#mr-sheet` on that id. */
export type OpenMergeRequestDetailRequest = {
  readonly mergeRequestId: string;
};

/** Requests between views that never import each other; the receiving lot subscribes, the sender requests. */
export type ShellIntents = {
  readonly openTribunal: IntentChannel<OpenTribunalRequest>;
  readonly focusReviewQueue: IntentChannel<FocusReviewQueueRequest>;
  /** 251 `request`s it after a successful reports purge; 248 reloads the review files. */
  readonly reviewFilesChanged: IntentChannel<ReviewFilesChange>;
  /** 248 `request`s it when a queue row is selected or explained; 249 subscribes. */
  readonly openPullRequestDetail: IntentChannel<PullRequestDetailRequest>;
  readonly openMergeRequestDetail: IntentChannel<OpenMergeRequestDetailRequest>;
  /** 249 `request`s the queue actions its drawer buttons share with the queue; 248 subscribes. */
  readonly reviewQueueCommand: IntentChannel<ReviewQueueCommand>;
};

/** Everything the shell hands to a view slot. Instantiated once by `app.main.ts`. */
export type ShellPorts = {
  readonly httpClient: HttpClient;
  readonly realtimeClient: RealtimeClient;
  readonly scheduler: Scheduler;
  readonly translator: Translator;
  readonly storage: BrowserStorage;
  readonly language: LanguagePort;
  readonly projectSelection: ProjectSelectionPort;
  readonly repositories: RepositoriesPort;
  readonly navigation: NavigationPort;
  readonly navigationBadges: NavigationBadgesPort;
  readonly notifier: Notifier;
  readonly sessionActivity: SessionActivity;
  readonly loading: LoadingTracker;
  readonly reviewJobs: ReviewJobsFeed;
  readonly reviewQueueRows: ReviewQueueRowsPort;
  readonly icons: IconRenderer;
  readonly clipboard: ClipboardWriter;
  readonly intents: ShellIntents;
  /** Header capacity total (`/api/overview` `headerCapacity.totalCapacity`), 2 before the first answer. */
  readonly reviewCapacity: ReadableValue<number>;
  /** Published by the worktrees view, read by the health pill. */
  readonly worktreeHealth: WorktreeHealthPort;
  /** Review queue (248) provides the SLA breach preview, the settings dialog (252) reads it. */
  readonly slaImpactPreview: SlaImpactPreview;
  /** PR detail (249) publishes the pull requests whose brief is loading, the queue (248) reads them. */
  readonly explainingPullRequests: ExplainingPullRequestsPort;
};

/**
 * The extension point of a wave-3 lot: `src/frontend/main/slots/<slot>.slot.main.ts` exports one.
 * `mount` finds its containers by their legacy ids, composes its module(s) with the ports it needs
 * and returns the unmount function. `translations` are merged into the page translator.
 */
export type ViewSlot = {
  readonly translations: readonly TranslationDictionary[];
  mount(ports: ShellPorts): () => void;
};

/** Registered for every view until its lot replaces it: the legacy containers stay empty. */
export function placeholderViewSlot(): ViewSlot {
  return { translations: [], mount: () => () => {} };
}
