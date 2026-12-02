export const HEARING_PHASES = ['opening', 'audit', 'contradiction', 'verdict'] as const;
export type HearingPhase = (typeof HEARING_PHASES)[number];

export const TRIBUNAL_ROLE_STATUSES = ['idle', 'running', 'done', 'timeout', 'failed'] as const;
export type TribunalRoleStatus = (typeof TRIBUNAL_ROLE_STATUSES)[number];

export const HEARING_EVENT_TAGS = [
  'DISPATCH',
  'BLOCKER',
  'ARCHITECTURE',
  'CLEAN_CODE',
  'TESTS',
  'OBJECTION',
  'VERDICT',
  'SYSTEM',
] as const;
export type HearingEventTag = (typeof HEARING_EVENT_TAGS)[number];

export type HearingPlatform = 'gitlab' | 'github';

/** A review role of the orchestrated hearing (`greffe`, `lot:bugs`, …, `arbitre`). */
export type TribunalRole = string;

export type TribunalPersona = {
  readonly role: TribunalRole;
  readonly displayName: string;
  readonly portraitPreset: TribunalRole;
  readonly accentColor: string;
  readonly titleFr: string;
  readonly voiceTaglineFr: string;
  readonly badgeFr: string;
  readonly badgeEn: string;
  readonly toolPermissions: string;
};

export type TribunalRoleSnapshot = {
  readonly role: TribunalRole;
  readonly persona: TribunalPersona;
  readonly status: TribunalRoleStatus;
  readonly providerLabel: string;
  readonly modelLabel: string;
  readonly durationMilliseconds: number | null;
  readonly totalTokens: number;
  readonly costUsd: number;
};

export type HearingEvent = {
  readonly id: string;
  readonly timestamp: string;
  readonly phase: HearingPhase;
  readonly sender: TribunalRole;
  readonly recipients: readonly TribunalRole[];
  readonly tag: HearingEventTag;
  readonly text: string;
};

export type TribunalHearing = {
  readonly jobId: string;
  readonly mergeRequestNumber: number;
  readonly platform: HearingPlatform;
  readonly projectPath: string;
  readonly title: string;
  readonly sourceBranch: string | null;
  readonly targetBranch: string | null;
  readonly isLive: boolean;
  readonly activePhase: HearingPhase;
  readonly providerLabel: string;
  readonly startedAt: string;
  readonly roles: readonly TribunalRoleSnapshot[];
  readonly events: readonly HearingEvent[];
};

export type TribunalHearingSummary = {
  readonly jobId: string;
  readonly mergeRequestNumber: number;
  readonly platform: HearingPlatform;
  readonly title: string;
  readonly isLive: boolean;
};

export type TribunalOverview = {
  readonly reviewMode: 'single' | 'orchestrated';
  readonly hasActiveOrchestratedReview: boolean;
  readonly defaultJobId: string | null;
  readonly hearings: readonly TribunalHearingSummary[];
};

export function roleOf(
  hearing: TribunalHearing | null,
  role: TribunalRole,
): TribunalRoleSnapshot | null {
  return hearing?.roles.find((entry) => entry.role === role) ?? null;
}
