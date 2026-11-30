import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { loadProjectConfig } from '@/config/projectConfig.js';
import { reviewModeOf } from '@/modules/claude-invocation/entities/roleSession/reviewOrchestration.js';
import { isReviewRole } from '@/modules/claude-invocation/entities/roleSession/reviewRole.js';
import type { RoleSessionJobGateway } from '@/modules/claude-invocation/entities/roleSession/roleSessionJob.gateway.js';
import {
  DEFAULT_AI_PROVIDER,
  getAiProviderDescriptor,
} from '@/modules/shared-kernel/entities/aiProvider/aiProvider.js';
import type { TokenUsageGateway } from '@/modules/token-accounting/entities/tokenUsage/tokenUsage.gateway.js';
import type { ReviewRequestTrackingGateway } from '@/modules/tracking/entities/tracking/reviewRequestTracking.gateway.js';
import type {
  ProjectPersonaOverrides,
  RolePersonaOverride,
} from '@/modules/tribunal/entities/hearing/rolePersonaRoster.js';
import type {
  RawHearingDetailSource,
  RawHearingRecord,
  RawProjectHearingSources,
  TribunalJobSourceGateway,
} from '@/modules/tribunal/entities/hearing/tribunalJobSource.gateway.js';

export interface QueueJobSnapshot {
  id: string;
  platform: 'gitlab' | 'github';
  projectPath: string;
  localPath: string;
  mrNumber: number;
  title?: string;
  mrUrl?: string;
  status: string;
  jobType?: 'review' | 'followup';
  startedAt?: string;
  completedAt?: string;
}

export interface TribunalJobSourceCompositeDependencies {
  getJobsStatus: () => { active: QueueJobSnapshot[]; recent: QueueJobSnapshot[] };
  roleSessionJobGateway: RoleSessionJobGateway;
  tokenUsageGateway: TokenUsageGateway;
  trackingGateway: ReviewRequestTrackingGateway;
  getRepositories: () => Array<{ localPath: string; enabled: boolean }>;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readRawTribunalMetadata(localPath: string): {
  personaOverrides: ProjectPersonaOverrides;
  providerLabel: string | null;
} {
  const configPath = join(localPath, '.claude', 'reviews', 'config.json');
  if (!existsSync(configPath)) {
    return { personaOverrides: {}, providerLabel: null };
  }
  try {
    const raw: unknown = JSON.parse(readFileSync(configPath, 'utf-8'));
    if (!isPlainRecord(raw) || !isPlainRecord(raw.tribunal)) {
      return { personaOverrides: {}, providerLabel: null };
    }
    const providerLabel =
      typeof raw.tribunal.providerLabel === 'string' ? raw.tribunal.providerLabel : null;
    const personaOverrides: ProjectPersonaOverrides = {};
    if (isPlainRecord(raw.tribunal.personas)) {
      for (const [key, value] of Object.entries(raw.tribunal.personas)) {
        if (!isReviewRole(key) || !isPlainRecord(value)) continue;
        const override: RolePersonaOverride = {};
        if (typeof value.displayName === 'string') override.displayName = value.displayName;
        if (typeof value.accentColor === 'string') override.accentColor = value.accentColor;
        if (typeof value.voiceTaglineFr === 'string')
          override.voiceTaglineFr = value.voiceTaglineFr;
        if (typeof value.voiceTaglineEn === 'string')
          override.voiceTaglineEn = value.voiceTaglineEn;
        if (isReviewRole(value.portraitPreset)) override.portraitPreset = value.portraitPreset;
        personaOverrides[key] = override;
      }
    }
    return { personaOverrides, providerLabel };
  } catch {
    return { personaOverrides: {}, providerLabel: null };
  }
}

export class TribunalJobSourceCompositeGateway implements TribunalJobSourceGateway {
  constructor(private readonly deps: TribunalJobSourceCompositeDependencies) {}

  async listProjectHearings(localPath: string): Promise<RawProjectHearingSources> {
    let projectConfig;
    try {
      projectConfig = loadProjectConfig(localPath);
    } catch {
      projectConfig = undefined;
    }

    const reviewMode = reviewModeOf(projectConfig?.review ?? null);
    const providerId = projectConfig?.provider ?? DEFAULT_AI_PROVIDER;
    const defaultModel =
      projectConfig?.model ??
      projectConfig?.defaultModel ??
      getAiProviderDescriptor(providerId).defaultModel;
    const roleTimeoutMinutes = projectConfig?.review?.roleTimeoutMinutes ?? 15;
    const tribunalMeta = readRawTribunalMetadata(localPath);
    const providerLabel =
      tribunalMeta.providerLabel ?? getAiProviderDescriptor(providerId).displayName;

    const tracking = this.deps.trackingGateway.loadTracking(localPath);
    const trackedByMr = new Map((tracking?.mrs ?? []).map((mr) => [mr.mrNumber, mr]));
    const jobsStatus = this.deps.getJobsStatus();
    const hearingsById = new Map<string, RawHearingRecord>();

    for (const job of [...jobsStatus.active, ...jobsStatus.recent]) {
      if (job.localPath !== localPath) continue;
      if (job.jobType === 'followup') continue;
      const lookup = this.deps.roleSessionJobGateway.find(job.id);
      const roleSessions = lookup.status === 'found' ? lookup.job.roleSessions : [];
      const isOrchestratedCandidate = reviewMode === 'orchestrated' || roleSessions.length > 0;
      if (!isOrchestratedCandidate) continue;

      const tracked = trackedByMr.get(job.mrNumber);
      hearingsById.set(job.id, {
        jobId: job.id,
        mrNumber: job.mrNumber,
        platform: job.platform,
        projectPath: job.projectPath,
        localPath,
        worktreePath: lookup.status === 'found' ? lookup.job.worktreePath : null,
        title: job.title ?? tracked?.title ?? `PR #${job.mrNumber}`,
        url: job.mrUrl ?? tracked?.url ?? '',
        sourceBranch: tracked?.sourceBranch ?? null,
        targetBranch: tracked?.targetBranch ?? null,
        status:
          job.status === 'running' || job.status === 'queued'
            ? 'running'
            : job.status === 'failed'
              ? 'failed'
              : 'completed',
        startedAt: job.startedAt ?? new Date().toISOString(),
        completedAt: job.completedAt ?? null,
        roleSessions,
      });
    }

    const tokenRecords = await this.deps.tokenUsageGateway.loadAll(localPath);
    for (const record of tokenRecords) {
      if (!record.role || hearingsById.has(record.jobId)) continue;
      const tracked = trackedByMr.get(record.mrNumber);
      const lookup = this.deps.roleSessionJobGateway.find(record.jobId);
      hearingsById.set(record.jobId, {
        jobId: record.jobId,
        mrNumber: record.mrNumber,
        platform: record.platform,
        projectPath: record.projectPath,
        localPath,
        worktreePath: lookup.status === 'found' ? lookup.job.worktreePath : null,
        title: tracked?.title ?? `PR #${record.mrNumber}`,
        url: tracked?.url ?? '',
        sourceBranch: tracked?.sourceBranch ?? null,
        targetBranch: tracked?.targetBranch ?? null,
        status: 'completed',
        startedAt: record.recordedAt,
        completedAt: record.recordedAt,
        roleSessions: lookup.status === 'found' ? lookup.job.roleSessions : [],
      });
    }

    return {
      reviewMode,
      providerLabel,
      defaultModel,
      roleTimeoutMinutes,
      personaOverrides: tribunalMeta.personaOverrides,
      hearings: [...hearingsById.values()],
    };
  }

  async findHearingByJobId(jobId: string): Promise<RawHearingDetailSource | null> {
    const repositories = this.deps.getRepositories().filter((repo) => repo.enabled);
    for (const repo of repositories) {
      const projectSources = await this.listProjectHearings(repo.localPath);
      const match = projectSources.hearings.find((item) => item.jobId === jobId);
      if (match) {
        return {
          hearing: match,
          providerLabel: projectSources.providerLabel,
          defaultModel: projectSources.defaultModel,
          roleTimeoutMinutes: projectSources.roleTimeoutMinutes,
          personaOverrides: projectSources.personaOverrides,
        };
      }
    }
    return null;
  }
}
