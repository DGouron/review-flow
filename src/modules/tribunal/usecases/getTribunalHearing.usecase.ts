import type {
  BackgroundSession,
  RoleSessionGateway,
} from '@/modules/claude-invocation/entities/roleSession/roleSession.gateway.js';
import type { TokenUsageGateway } from '@/modules/token-accounting/entities/tokenUsage/tokenUsage.gateway.js';
import type { TribunalHearingSnapshot } from '@/modules/tribunal/entities/hearing/hearing.schema.js';
import { deriveTribunalHearingSnapshot } from '@/modules/tribunal/entities/hearing/hearingDerivation.js';
import {
  resolveProviderDisplayName,
  resolveRolePersonaRoster,
} from '@/modules/tribunal/entities/hearing/rolePersonaRoster.js';
import type { TribunalJobSourceGateway } from '@/modules/tribunal/entities/hearing/tribunalJobSource.gateway.js';
import type {
  TranscriptMessageEntry,
  TribunalTranscriptGateway,
} from '@/modules/tribunal/entities/hearing/tribunalTranscript.gateway.js';

const MINUTE_MS = 60_000;

export interface GetTribunalHearingInput {
  jobId: string;
  now?: Date;
}

export interface GetTribunalHearingDependencies {
  jobSourceGateway: TribunalJobSourceGateway;
  roleSessionGateway: RoleSessionGateway;
  tokenUsageGateway: TokenUsageGateway;
  transcriptGateway: TribunalTranscriptGateway;
}

export class GetTribunalHearingUseCase {
  constructor(private readonly deps: GetTribunalHearingDependencies) {}

  async execute(input: GetTribunalHearingInput): Promise<TribunalHearingSnapshot | null> {
    const detail = await this.deps.jobSourceGateway.findHearingByJobId(input.jobId);
    if (detail === null) return null;

    const now = input.now ?? new Date();
    const { hearing } = detail;
    const isLive = hearing.status === 'running';

    let backgroundSessions: BackgroundSession[] = [];
    if (isLive) {
      try {
        const listing = await this.deps.roleSessionGateway.listBackgroundSessions();
        if (listing.status === 'listed') {
          backgroundSessions = listing.sessions;
        }
      } catch {
        backgroundSessions = [];
      }
    }

    const allTokenRecords = await this.deps.tokenUsageGateway.loadAll(hearing.localPath);
    const jobTokenRecords = allTokenRecords.filter((record) => record.jobId === hearing.jobId);

    const cwd = hearing.worktreePath ?? hearing.localPath;
    const transcriptEntries: TranscriptMessageEntry[] = [];
    for (const session of hearing.roleSessions) {
      const entries = await this.deps.transcriptGateway.readSessionEntries({
        sessionId: session.sessionId,
        cwd,
        role: session.role,
      });
      transcriptEntries.push(...entries);
    }

    return deriveTribunalHearingSnapshot({
      jobId: hearing.jobId,
      mrNumber: hearing.mrNumber,
      platform: hearing.platform,
      projectPath: hearing.projectPath,
      title: hearing.title,
      url: hearing.url,
      sourceBranch: hearing.sourceBranch,
      targetBranch: hearing.targetBranch,
      isLive,
      providerLabel: resolveProviderDisplayName(detail.providerLabel),
      defaultModel: detail.defaultModel,
      startedAt: hearing.startedAt,
      completedAt: hearing.completedAt,
      timeoutMs: detail.roleTimeoutMinutes * MINUTE_MS,
      now,
      personas: resolveRolePersonaRoster(detail.personaOverrides),
      roleSessions: hearing.roleSessions,
      backgroundSessions,
      tokenRecords: jobTokenRecords,
      transcriptEntries,
    });
  }
}
