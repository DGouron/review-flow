import type {
  HearingEventTag,
  HearingPlatform,
  TribunalHearing,
  TribunalRole,
  TribunalRoleStatus,
} from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import { roleOf } from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import type { Translator } from '@/frontend/shared/foundation/translator.js';

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function timeOfDay(timestamp: string): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(11, 19);
}

/** The words and formats every part of the Tribunal view shares (legacy `tribunalView.js` helpers). */
export class HearingTextPresenter {
  constructor(private readonly translator: Translator) {}

  translate(key: string, parameters?: Readonly<Record<string, string | number>>): string {
    return this.translator.translate(key, parameters);
  }

  reference(platform: HearingPlatform, mergeRequestNumber: number): string {
    return `${platform === 'gitlab' ? '!' : '#'}${mergeRequestNumber}`;
  }

  /** `2m 05s`, `45s`, or `—` when unknown. */
  duration(milliseconds: number | null): string {
    if (milliseconds === null || !Number.isFinite(milliseconds)) return '—';
    const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return minutes > 0 ? `${minutes}m ${pad(seconds)}s` : `${seconds}s`;
  }

  compactTokens(tokens: number): string {
    if (!Number.isFinite(tokens) || tokens <= 0) return '0';
    if (tokens >= 1000) return `${(tokens / 1000).toFixed(1)}k`;
    return String(tokens);
  }

  /** `mm:ss` since the hearing started, or the UTC time of day when that is not computable. */
  hearingClock(timestamp: string, startedAt: string): string {
    const elapsedMilliseconds = Date.parse(timestamp) - Date.parse(startedAt);
    if (!Number.isFinite(elapsedMilliseconds) || elapsedMilliseconds < 0) {
      return timeOfDay(timestamp);
    }
    const totalSeconds = Math.floor(elapsedMilliseconds / 1000);
    return `${pad(Math.floor(totalSeconds / 60))}:${pad(totalSeconds % 60)}`;
  }

  roleNames(hearing: TribunalHearing, roles: readonly TribunalRole[]): string {
    return roles.map((role) => roleOf(hearing, role)?.persona.displayName ?? role).join(', ');
  }

  tag(tag: HearingEventTag): string {
    return this.translator.translate(`tribunal.tag.${tag}`);
  }

  status(status: TribunalRoleStatus): string {
    return this.translator.translate(`tribunal.status.${status}`);
  }
}
