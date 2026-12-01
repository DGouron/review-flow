import type { RoleSessionRecord } from '@/modules/claude-invocation/entities/roleSession/roleSession.schema.js';
import type { ProjectPersonaOverrides } from '@/modules/tribunal/entities/hearing/rolePersonaRoster.js';

export type RawHearingRecord = {
  jobId: string;
  mrNumber: number;
  platform: 'gitlab' | 'github';
  projectPath: string;
  localPath: string;
  worktreePath: string | null;
  title: string;
  url: string;
  sourceBranch: string | null;
  targetBranch: string | null;
  status: 'running' | 'completed' | 'failed';
  startedAt: string;
  completedAt: string | null;
  roleSessions: RoleSessionRecord[];
};

export type RawProjectHearingSources = {
  reviewMode: 'single' | 'orchestrated';
  providerLabel: string;
  defaultModel: string;
  roleTimeoutMinutes: number;
  personaOverrides: ProjectPersonaOverrides;
  hearings: RawHearingRecord[];
};

export type RawHearingDetailSource = {
  hearing: RawHearingRecord;
  providerLabel: string;
  defaultModel: string;
  roleTimeoutMinutes: number;
  personaOverrides: ProjectPersonaOverrides;
};

export interface TribunalJobSourceGateway {
  listProjectHearings(localPath: string): Promise<RawProjectHearingSources>;
  findHearingByJobId(jobId: string): Promise<RawHearingDetailSource | null>;
}
