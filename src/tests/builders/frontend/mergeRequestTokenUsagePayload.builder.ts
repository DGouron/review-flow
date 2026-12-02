import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type TotalsPayload = {
  durationMinutes: number | null;
  turns: number | null;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  costUsd: string;
};

type SessionPayload = TotalsPayload & {
  sessionId: string | null;
  jobType: 'review' | 'followup';
  role: string | null;
  model: string;
  recordedAt: string;
};

export type MergeRequestTokenUsagePayload = {
  isEmpty: boolean;
  showsRoles: boolean;
  sessions: SessionPayload[];
  total: TotalsPayload;
  cacheReadSharePercent: number | null;
  costVsProjectMedian: number | null;
};

const REVIEW_SESSION: SessionPayload = {
  sessionId: 'session-1',
  jobType: 'review',
  role: null,
  model: 'opus',
  recordedAt: '2026-12-01T09:00:00.000Z',
  durationMinutes: 12,
  turns: 30,
  inputTokens: 1000,
  outputTokens: 2000,
  cacheReadTokens: 45_600,
  cacheWriteTokens: 300,
  costUsd: '$1.20',
};

/** The `/api/token-usage/merge-request` answer (server `MergeRequestTokenUsagePresenter`). */
export class MergeRequestTokenUsagePayloadBuilder extends EntityBuilder<
  MergeRequestTokenUsagePayload,
  MergeRequestTokenUsagePayload
> {
  constructor() {
    super({
      isEmpty: false,
      showsRoles: false,
      sessions: [REVIEW_SESSION],
      total: { ...REVIEW_SESSION },
      cacheReadSharePercent: 88,
      costVsProjectMedian: null,
    });
  }

  empty(): this {
    this.props.isEmpty = true;
    this.props.sessions = [];
    return this;
  }

  withRoleAndNoDuration(role: string): this {
    this.props.showsRoles = true;
    this.props.sessions = [{ ...REVIEW_SESSION, role, jobType: 'followup', durationMinutes: null }];
    this.props.total = { ...REVIEW_SESSION, durationMinutes: null };
    return this;
  }

  costing(ratio: number): this {
    this.props.costVsProjectMedian = ratio;
    this.props.cacheReadSharePercent = null;
    return this;
  }

  build(): MergeRequestTokenUsagePayload {
    return structuredClone(this.props);
  }
}
