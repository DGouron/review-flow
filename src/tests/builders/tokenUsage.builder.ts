import type {
  TokenUsage,
  TokenUsageRecord,
} from '@/modules/token-accounting/entities/tokenUsage/tokenUsage.schema.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class TokenUsageBuilder extends EntityBuilder<TokenUsage, TokenUsage> {
  constructor() {
    super({
      inputTokens: 1000,
      outputTokens: 200,
      cacheCreationInputTokens: 100,
      cacheReadInputTokens: 500,
      costUsd: 0.01,
    });
  }

  withCostUsd(costUsd: TokenUsage['costUsd']): this {
    this.props.costUsd = costUsd;
    return this;
  }

  build(): TokenUsage {
    return structuredClone(this.props);
  }
}

export class TokenUsageRecordBuilder extends EntityBuilder<TokenUsageRecord, TokenUsageRecord> {
  constructor() {
    super({
      jobId: 'job-test-123',
      mrNumber: 42,
      platform: 'gitlab',
      projectPath: 'owner/repo',
      model: 'claude-opus-4-7',
      recordedAt: '2025-05-14T10:00:00Z',
      localPath: '/tmp/test-project',
      usage: new TokenUsageBuilder().build(),
    });
  }

  withJobId(jobId: TokenUsageRecord['jobId']): this {
    this.props.jobId = jobId;
    return this;
  }

  withMrNumber(mrNumber: TokenUsageRecord['mrNumber']): this {
    this.props.mrNumber = mrNumber;
    return this;
  }

  withProjectPath(projectPath: TokenUsageRecord['projectPath']): this {
    this.props.projectPath = projectPath;
    return this;
  }

  withModel(model: TokenUsageRecord['model']): this {
    this.props.model = model;
    return this;
  }

  withProvider(provider: TokenUsageRecord['provider']): this {
    this.props.provider = provider;
    return this;
  }

  withRecordedAt(recordedAt: TokenUsageRecord['recordedAt']): this {
    this.props.recordedAt = recordedAt;
    return this;
  }

  withLocalPath(localPath: TokenUsageRecord['localPath']): this {
    this.props.localPath = localPath;
    return this;
  }

  withUsage(usage: TokenUsageRecord['usage']): this {
    this.props.usage = structuredClone(usage);
    return this;
  }

  withDurationMs(durationMs: TokenUsageRecord['durationMs']): this {
    this.props.durationMs = durationMs;
    return this;
  }

  withTurns(turns: TokenUsageRecord['turns']): this {
    this.props.turns = turns;
    return this;
  }

  withRole(role: TokenUsageRecord['role']): this {
    this.props.role = role;
    return this;
  }

  withJobType(jobType: TokenUsageRecord['jobType']): this {
    this.props.jobType = jobType;
    return this;
  }

  withSessionId(sessionId: TokenUsageRecord['sessionId']): this {
    this.props.sessionId = sessionId;
    return this;
  }

  build(): TokenUsageRecord {
    return structuredClone(this.props);
  }
}
