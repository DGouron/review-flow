import type {
  HealthInput,
  HealthTone,
  PlatformHealth,
} from '@/frontend/modules/systemHealth/entities/systemHealth.js';
import { healthTones } from '@/frontend/modules/systemHealth/entities/systemHealth.js';
import type {
  HealthLineViewModel,
  HealthPanelViewModel,
} from '@/frontend/modules/systemHealth/interface-adapters/viewModels/systemHealth.viewModel.js';
import { formatBytes } from '@/frontend/shared/format/byteSize.js';
import type { Presenter } from '@/frontend/shared/foundation/presenter.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';
import type { ServerVersion } from '@/frontend/shared/shell/serverStatusFeed.js';
import type { WorktreeHealth } from '@/frontend/shared/shell/worktreeHealth.js';

/** Legacy `renderHealthPillHtml` + `renderHealthLinesHtml` (SPEC-230). */
export class HealthPanelPresenter implements Presenter<HealthInput, HealthPanelViewModel> {
  constructor(private readonly translator: Translator) {}

  present(input: HealthInput): HealthPanelViewModel {
    const tones = healthTones(input);
    return {
      tone: tones.overall,
      pillLabel: this.translate(`systemHealth.label.${tones.overall}`),
      title: this.translate('systemHealth.title'),
      versionTag: `v${input.version.current}`,
      recheckLabel: this.translate('systemHealth.recheck'),
      lines: [
        this.line(
          tones.aiEngine,
          'systemHealth.aiEngine',
          this.aiEngineValue(input, tones.aiEngine),
        ),
        this.line(
          tones.platform,
          input.platform.platform === 'gitlab'
            ? 'systemHealth.platform.gitlab'
            : 'systemHealth.platform',
          this.platformValue(input.platform, tones.platform),
        ),
        this.line(
          tones.updates,
          'systemHealth.updates',
          this.translate(`systemHealth.updates.${input.connection}`),
        ),
        this.line(tones.worktrees, 'systemHealth.worktrees', this.worktreesValue(input.worktrees)),
        {
          ...this.line(tones.version, 'systemHealth.version', this.versionValue(input.version)),
          valueClassName: `health-line-value tone-${tones.version}`,
        },
      ],
    };
  }

  private line(tone: HealthTone, labelKey: string, value: string): HealthLineViewModel {
    return {
      tone,
      label: this.translate(labelKey),
      value,
      valueClassName: 'health-line-value',
    };
  }

  private aiEngineValue(input: HealthInput, tone: HealthTone): string {
    if (tone === 'checking') return this.translate('systemHealth.checking');
    return input.aiEngine.detail ?? this.translate('systemHealth.checkFailed');
  }

  private platformValue(platform: PlatformHealth, tone: HealthTone): string {
    if (tone === 'neutral') return this.translate('systemHealth.platform.none');
    if (tone === 'checking') return this.translate('systemHealth.checking');
    if (platform.state === 'ok') {
      return this.translate('systemHealth.platform.authenticated', { user: platform.user ?? '' });
    }
    return platform.message ?? this.translate('systemHealth.checkFailed');
  }

  private worktreesValue(worktrees: WorktreeHealth | null): string {
    if (worktrees === null) return '';
    const summary = this.translate('systemHealth.worktrees.summary', {
      active: String(worktrees.activeCount),
      disk: formatBytes(worktrees.totalSizeBytes),
    });
    return worktrees.degradedCount > 0
      ? `${summary} · ${this.translate('systemHealth.worktrees.failed', { count: String(worktrees.degradedCount) })}`
      : summary;
  }

  private versionValue(version: ServerVersion): string {
    const status =
      version.updateAvailable && version.latest
        ? this.translate('systemHealth.version.available', { version: version.latest })
        : this.translate('systemHealth.version.upToDate');
    return `v${version.current} · ${status}`;
  }

  private translate(key: string, parameters?: Readonly<Record<string, string>>): string {
    return this.translator.translate(key, parameters);
  }
}
