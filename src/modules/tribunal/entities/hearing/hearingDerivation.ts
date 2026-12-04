import {
  REVIEW_ROLES,
  type ReviewRole,
} from '@/modules/claude-invocation/entities/roleSession/reviewRole.js';
import type { BackgroundSession } from '@/modules/claude-invocation/entities/roleSession/roleSession.gateway.js';
import type { RoleSessionRecord } from '@/modules/claude-invocation/entities/roleSession/roleSession.schema.js';
import { roleSessionProgressOf } from '@/modules/claude-invocation/entities/roleSession/roleSessionProgress.js';
import type { TokenUsageRecord } from '@/modules/token-accounting/entities/tokenUsage/tokenUsage.schema.js';
import type {
  HearingEvent,
  HearingEventTag,
  HearingPhase,
  TribunalHearingSnapshot,
  TribunalRolePersona,
  TribunalRoleSnapshot,
  TribunalRoleStatus,
} from '@/modules/tribunal/entities/hearing/hearing.schema.js';
import { redactTranscriptText } from '@/modules/tribunal/entities/hearing/transcriptRedactor.js';
import type { TranscriptMessageEntry } from '@/modules/tribunal/entities/hearing/tribunalTranscript.gateway.js';

const LOT_ROLES: readonly ReviewRole[] = [
  'lot:bugs',
  'lot:architecture',
  'lot:lisibilite',
  'lot:tests',
];

export interface HearingDerivationInput {
  jobId: string;
  mrNumber: number;
  platform: 'gitlab' | 'github';
  projectPath: string;
  title: string;
  url: string;
  sourceBranch: string | null;
  targetBranch: string | null;
  isLive: boolean;
  providerLabel: string;
  defaultModel: string;
  startedAt: string;
  completedAt: string | null;
  timeoutMs: number;
  now: Date;
  personas: readonly TribunalRolePersona[];
  roleSessions: readonly RoleSessionRecord[];
  backgroundSessions: readonly BackgroundSession[];
  tokenRecords: readonly TokenUsageRecord[];
  transcriptEntries: readonly TranscriptMessageEntry[];
}

function phaseForRole(role: ReviewRole, tag: HearingEventTag): HearingPhase {
  if (tag === 'DISPATCH' || role === 'greffe') return 'opening';
  if (role === 'contradiction' || tag === 'OBJECTION') return 'contradiction';
  if (role === 'arbitre' || tag === 'VERDICT') return 'verdict';
  return 'audit';
}

function deriveRoleStatus(
  role: ReviewRole,
  input: {
    isLive: boolean;
    sessionRecord: RoleSessionRecord | null;
    bgSession: BackgroundSession | null;
    hasTokenRecord: boolean;
    hasTranscript: boolean;
    timeoutMs: number;
    now: Date;
  },
): TribunalRoleStatus {
  if (input.sessionRecord !== null) {
    if (!input.isLive) {
      return 'done';
    }
    const launchedAt = new Date(input.sessionRecord.launchedAt);
    const progress = roleSessionProgressOf({
      listed: input.bgSession !== null,
      status: input.bgSession?.status ?? null,
      state: input.bgSession?.state ?? null,
      launchedAt: Number.isNaN(launchedAt.getTime()) ? input.now : launchedAt,
      now: input.now,
      timeoutMs: input.timeoutMs,
    });
    return progress;
  }
  if (input.hasTokenRecord || input.hasTranscript) {
    return 'done';
  }
  if (!input.isLive && role === 'greffe') {
    return 'done';
  }
  return 'idle';
}

function deriveActivePhase(
  roles: readonly TribunalRoleSnapshot[],
  events: readonly HearingEvent[],
): HearingPhase {
  const byRole = new Map<ReviewRole, TribunalRoleStatus>(
    roles.map((entry) => [entry.role, entry.status]),
  );
  if (byRole.get('arbitre') !== 'idle') return 'verdict';
  if (byRole.get('contradiction') !== 'idle') return 'contradiction';
  if (LOT_ROLES.some((lot) => byRole.get(lot) !== 'idle')) return 'audit';
  const lastEvent = events[events.length - 1];
  return lastEvent?.phase ?? 'opening';
}

function buildFallbackEvents(
  input: HearingDerivationInput,
  roles: readonly TribunalRoleSnapshot[],
): HearingEvent[] {
  const events: HearingEvent[] = [];
  const prefix = input.platform === 'gitlab' ? '!' : '#';
  const greffe = roles.find((entry) => entry.role === 'greffe');
  if (greffe && greffe.status !== 'idle') {
    events.push({
      id: `${input.jobId}-evt-opening`,
      timestamp: greffe.startedAt ?? input.startedAt,
      phase: 'opening',
      sender: 'greffe',
      recipients: [...LOT_ROLES],
      tag: 'DISPATCH',
      text: `Audience ouverte pour ${prefix}${input.mrNumber} (${input.title}).`,
    });
  }
  for (const roleSnapshot of roles) {
    if (roleSnapshot.role === 'greffe' || roleSnapshot.status === 'idle') continue;
    const tag: HearingEventTag =
      roleSnapshot.role === 'lot:bugs'
        ? 'BLOCKER'
        : roleSnapshot.role === 'lot:architecture'
          ? 'ARCHITECTURE'
          : roleSnapshot.role === 'lot:lisibilite'
            ? 'CLEAN_CODE'
            : roleSnapshot.role === 'lot:tests'
              ? 'TESTS'
              : roleSnapshot.role === 'contradiction'
                ? 'OBJECTION'
                : 'VERDICT';
    events.push({
      id: `${input.jobId}-evt-${roleSnapshot.role}`,
      timestamp: roleSnapshot.startedAt ?? input.completedAt ?? input.startedAt,
      phase: phaseForRole(roleSnapshot.role, tag),
      sender: roleSnapshot.role,
      recipients: [roleSnapshot.role === 'arbitre' ? 'greffe' : 'arbitre'],
      tag,
      text: `${roleSnapshot.persona.displayName} (${roleSnapshot.status}) — ${roleSnapshot.persona.titleFr}.`,
    });
  }
  return events;
}

export function deriveTribunalHearingSnapshot(
  input: HearingDerivationInput,
): TribunalHearingSnapshot {
  const bgById = new Map<string, BackgroundSession>(
    input.backgroundSessions.map((session) => [session.sessionId, session]),
  );
  const recordByRole = new Map<ReviewRole, RoleSessionRecord>();
  for (const record of input.roleSessions) {
    recordByRole.set(record.role, record);
  }
  const tokensByRole = new Map<ReviewRole, TokenUsageRecord[]>();
  for (const tokenRecord of input.tokenRecords) {
    if (!tokenRecord.role) continue;
    const existing = tokensByRole.get(tokenRecord.role) ?? [];
    existing.push(tokenRecord);
    tokensByRole.set(tokenRecord.role, existing);
  }

  const sanitizedEvents: HearingEvent[] = input.transcriptEntries
    .map((entry, index): HearingEvent | null => {
      const redacted = redactTranscriptText(entry.text, input.projectPath);
      if (redacted.length === 0) return null;
      return {
        id: `${input.jobId}-msg-${index}`,
        timestamp: entry.timestamp,
        phase: phaseForRole(entry.role, entry.tag),
        sender: entry.role,
        recipients: entry.recipients,
        tag: entry.tag,
        text: redacted,
      };
    })
    .filter((entry): entry is HearingEvent => entry !== null)
    .sort((left, right) => left.timestamp.localeCompare(right.timestamp));

  const latestStatementByRole = new Map<ReviewRole, string>();
  for (const event of sanitizedEvents) {
    latestStatementByRole.set(event.sender, event.text);
  }

  const personaByRole = new Map<ReviewRole, TribunalRolePersona>(
    input.personas.map((persona) => [persona.role, persona]),
  );

  const roles: TribunalRoleSnapshot[] = REVIEW_ROLES.map((role) => {
    const persona = personaByRole.get(role) ?? input.personas[0];
    const sessionRecord = recordByRole.get(role) ?? null;
    const bgSession = sessionRecord ? (bgById.get(sessionRecord.sessionId) ?? null) : null;
    const roleTokens = tokensByRole.get(role) ?? [];
    const totalTokens = roleTokens.reduce(
      (sum, item) => sum + item.usage.inputTokens + item.usage.outputTokens,
      0,
    );
    const costUsd = roleTokens.reduce((sum, item) => sum + item.usage.costUsd, 0);
    const measuredDuration = roleTokens.reduce((sum, item) => sum + (item.durationMs ?? 0), 0);
    const launchedMs = sessionRecord ? Date.parse(sessionRecord.launchedAt) : Number.NaN;
    const liveDuration =
      !Number.isNaN(launchedMs) && input.isLive
        ? Math.max(0, input.now.getTime() - launchedMs)
        : null;
    const durationMs = measuredDuration > 0 ? measuredDuration : liveDuration;
    const modelLabel = roleTokens[0]?.model ?? input.defaultModel;

    const status = deriveRoleStatus(role, {
      isLive: input.isLive,
      sessionRecord,
      bgSession,
      hasTokenRecord: roleTokens.length > 0,
      hasTranscript: latestStatementByRole.has(role),
      timeoutMs: input.timeoutMs,
      now: input.now,
    });

    return {
      role,
      persona,
      status,
      providerLabel: input.providerLabel,
      modelLabel,
      durationMs,
      totalTokens,
      costUsd,
      startedAt: sessionRecord?.launchedAt ?? roleTokens[0]?.recordedAt ?? null,
      latestStatement: latestStatementByRole.get(role) ?? null,
    };
  });

  const events = sanitizedEvents.length > 0 ? sanitizedEvents : buildFallbackEvents(input, roles);
  const totalTokens = roles.reduce((sum, entry) => sum + entry.totalTokens, 0);
  const totalCostUsd = roles.reduce((sum, entry) => sum + entry.costUsd, 0);
  const startedMs = Date.parse(input.startedAt);
  const endMs = input.completedAt ? Date.parse(input.completedAt) : input.now.getTime();
  const totalDurationMs =
    Number.isNaN(startedMs) || Number.isNaN(endMs) ? 0 : Math.max(0, endMs - startedMs);

  return {
    jobId: input.jobId,
    mrNumber: input.mrNumber,
    platform: input.platform,
    projectPath: input.projectPath,
    title: input.title,
    url: input.url,
    sourceBranch: input.sourceBranch,
    targetBranch: input.targetBranch,
    isLive: input.isLive,
    activePhase: deriveActivePhase(roles, events),
    providerLabel: input.providerLabel,
    startedAt: input.startedAt,
    completedAt: input.completedAt,
    totalDurationMs,
    totalTokens,
    totalCostUsd,
    roles,
    events,
  };
}
