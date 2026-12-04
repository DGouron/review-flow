import type {
  RefusalMotive,
  UpdatePhase,
} from '@/frontend/modules/systemHealth/entities/versionUpdate.js';
import type {
  ManualUpdateViewModel,
  VersionUpdateButtonViewModel,
} from '@/frontend/modules/systemHealth/interface-adapters/viewModels/systemHealth.viewModel.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import type { ServerVersion } from '@/frontend/shared/shell/serverStatusFeed.js';

export type VersionUpdateInput = {
  readonly version: ServerVersion;
  readonly phase: UpdatePhase;
};

/** Legacy `renderVersionUpdateArea` + `setVersionCheckState` + `resolveRefusalWording`. */
export class VersionUpdatePresenter implements Presenter<
  VersionUpdateInput,
  VersionUpdateButtonViewModel
> {
  constructor(private readonly translator: Translator) {}

  present(input: VersionUpdateInput): VersionUpdateButtonViewModel {
    const latest = input.version.updateAvailable ? input.version.latest : null;
    if (latest === null) {
      const defaultLabel = this.translate('systemHealth.update.check');
      const checking = input.phase === 'checking';
      return {
        id: 'version-check-btn',
        action: 'check-for-updates',
        label: checking ? this.translate('systemHealth.update.checking') : defaultLabel,
        defaultLabel,
        tooltip: this.translate('systemHealth.update.checkTooltip'),
        disabled: checking,
      };
    }
    const defaultLabel = this.translate('systemHealth.update.available', { version: latest });
    const busyLabel =
      input.phase === 'updating'
        ? this.translate('systemHealth.update.updating')
        : input.phase === 'restarting'
          ? this.translate('systemHealth.update.restarting')
          : null;
    return {
      id: 'version-update-btn',
      action: 'trigger-version-update',
      label: busyLabel ?? defaultLabel,
      defaultLabel,
      tooltip: null,
      disabled: busyLabel !== null,
    };
  }

  presentManualUpdate(command: string): ManualUpdateViewModel {
    return {
      instruction: this.translate('systemHealth.update.permissionDenied'),
      command,
      copyLabel: this.translate('systemHealth.update.copyCommand'),
    };
  }

  message(key: 'upToDate' | 'failed' | 'restarting' | 'commandCopied'): string {
    return this.translate(`systemHealth.update.${key}`);
  }

  refusal(motive: RefusalMotive): string {
    switch (motive.kind) {
      case 'reviews-in-progress':
        return `${motive.count} ${this.translate('systemHealth.refusal.reviewsInProgress', {
          plural: motive.count === 1 ? '' : 's',
        })}`;
      case 'wrong-branch':
        return this.translate('systemHealth.refusal.wrongBranch');
      case 'dirty-checkout':
        return this.translate('systemHealth.refusal.dirtyCheckout');
      case 'missing-tool':
        return this.translate('systemHealth.refusal.missingTool', { tool: motive.tool });
      case 'fetch-failed':
        return `${this.translate('systemHealth.refusal.fetchFailed')} : ${motive.detail}`;
      case 'rebuild-failed':
        return this.translate('systemHealth.refusal.rebuildFailed');
      case 'latest-version-unavailable':
        return this.translate('systemHealth.refusal.latestVersionUnavailable');
      case 'version-not-on-registry':
        return this.translate('systemHealth.refusal.versionNotOnRegistry', {
          version: motive.version,
        });
      case 'install-not-applied':
        return this.translate('systemHealth.refusal.installNotApplied', {
          expected: motive.expectedVersion,
          installed: motive.installedVersion ?? '?',
        });
      case 'unknown':
        return this.translate('systemHealth.update.failed');
    }
  }

  private translate(key: string, parameters?: Readonly<Record<string, string>>): string {
    return this.translator.translate(key, parameters);
  }
}
