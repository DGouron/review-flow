import { z } from 'zod';

import { reviewRoleSchema } from '@/modules/claude-invocation/entities/roleSession/reviewRole.js';

export const HEARING_PHASES = ['opening', 'audit', 'contradiction', 'verdict'] as const;
export const hearingPhaseSchema = z.enum(HEARING_PHASES);
export type HearingPhase = z.infer<typeof hearingPhaseSchema>;

export const TRIBUNAL_ROLE_STATUSES = ['idle', 'running', 'done', 'timeout', 'failed'] as const;
export const tribunalRoleStatusSchema = z.enum(TRIBUNAL_ROLE_STATUSES);
export type TribunalRoleStatus = z.infer<typeof tribunalRoleStatusSchema>;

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
export const hearingEventTagSchema = z.enum(HEARING_EVENT_TAGS);
export type HearingEventTag = z.infer<typeof hearingEventTagSchema>;

export const tribunalRolePersonaSchema = z.object({
  role: reviewRoleSchema,
  displayName: z.string().min(1),
  portraitPreset: reviewRoleSchema,
  accentColor: z.string().min(1),
  titleFr: z.string().min(1),
  titleEn: z.string().min(1),
  voiceTaglineFr: z.string().min(1),
  voiceTaglineEn: z.string().min(1),
  badgeFr: z.string().min(1),
  badgeEn: z.string().min(1),
  toolPermissions: z.string().min(1),
});
export type TribunalRolePersona = z.infer<typeof tribunalRolePersonaSchema>;

export const tribunalRoleSnapshotSchema = z.object({
  role: reviewRoleSchema,
  persona: tribunalRolePersonaSchema,
  status: tribunalRoleStatusSchema,
  providerLabel: z.string().min(1),
  modelLabel: z.string().min(1),
  durationMs: z.number().nullable(),
  totalTokens: z.number(),
  costUsd: z.number(),
  startedAt: z.string().nullable(),
  latestStatement: z.string().nullable(),
});
export type TribunalRoleSnapshot = z.infer<typeof tribunalRoleSnapshotSchema>;

export const hearingEventSchema = z.object({
  id: z.string().min(1),
  timestamp: z.string().min(1),
  phase: hearingPhaseSchema,
  sender: reviewRoleSchema,
  recipients: z.array(reviewRoleSchema),
  tag: hearingEventTagSchema,
  text: z.string().min(1),
});
export type HearingEvent = z.infer<typeof hearingEventSchema>;

export const tribunalHearingSummarySchema = z.object({
  jobId: z.string().min(1),
  mrNumber: z.number().int().positive(),
  platform: z.enum(['gitlab', 'github']),
  title: z.string(),
  url: z.string(),
  isLive: z.boolean(),
  status: z.enum(['running', 'completed', 'failed']),
  startedAt: z.string(),
  completedAt: z.string().nullable(),
});
export type TribunalHearingSummary = z.infer<typeof tribunalHearingSummarySchema>;

export const tribunalHearingSnapshotSchema = z.object({
  jobId: z.string().min(1),
  mrNumber: z.number().int().positive(),
  platform: z.enum(['gitlab', 'github']),
  projectPath: z.string(),
  title: z.string(),
  url: z.string(),
  sourceBranch: z.string().nullable(),
  targetBranch: z.string().nullable(),
  isLive: z.boolean(),
  activePhase: hearingPhaseSchema,
  providerLabel: z.string().min(1),
  startedAt: z.string(),
  completedAt: z.string().nullable(),
  totalDurationMs: z.number(),
  totalTokens: z.number(),
  totalCostUsd: z.number(),
  roles: z.array(tribunalRoleSnapshotSchema),
  events: z.array(hearingEventSchema),
});
export type TribunalHearingSnapshot = z.infer<typeof tribunalHearingSnapshotSchema>;

export const tribunalProjectOverviewSchema = z.object({
  projectPath: z.string().min(1),
  reviewMode: z.enum(['single', 'orchestrated']),
  providerLabel: z.string().min(1),
  hasActiveOrchestratedReview: z.boolean(),
  defaultJobId: z.string().nullable(),
  hearings: z.array(tribunalHearingSummarySchema),
  personas: z.array(tribunalRolePersonaSchema),
});
export type TribunalProjectOverview = z.infer<typeof tribunalProjectOverviewSchema>;
