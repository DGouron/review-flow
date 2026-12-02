import { describe, it, expect, beforeEach } from 'vitest';

import { TrackTokenUsageUseCase } from '@/modules/token-accounting/usecases/trackTokenUsage/trackTokenUsage.usecase.js';
import { TokenUsageRecordBuilder } from '@/tests/builders/tokenUsage.builder.js';
import { StubTokenUsageGateway } from '@/tests/stubs/tokenUsage.stub.js';

describe('TrackTokenUsageUseCase', () => {
  let gateway: StubTokenUsageGateway;
  let useCase: TrackTokenUsageUseCase;

  beforeEach(() => {
    gateway = new StubTokenUsageGateway();
    useCase = new TrackTokenUsageUseCase(gateway);
  });

  it('should delegate to gateway', async () => {
    const record = new TokenUsageRecordBuilder().build();

    await useCase.execute(record);

    expect(gateway.records).toHaveLength(1);
    expect(gateway.records[0]).toEqual(record);
  });

  it('should record multiple calls', async () => {
    const record1 = new TokenUsageRecordBuilder().withJobId('job-1').build();
    const record2 = new TokenUsageRecordBuilder().withJobId('job-2').build();

    await useCase.execute(record1);
    await useCase.execute(record2);

    expect(gateway.records).toHaveLength(2);
  });
});
