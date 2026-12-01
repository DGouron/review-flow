import { describe, expect, it } from 'vitest';

import { GetTribunalHearingUseCase } from '@/modules/tribunal/usecases/getTribunalHearing.usecase.js';
import { StubRoleSessionGateway } from '@/tests/stubs/roleSession.stub.js';
import { StubTokenUsageGateway } from '@/tests/stubs/tokenUsage.stub.js';
import { StubTribunalJobSourceGateway } from '@/tests/stubs/tribunalJobSource.stub.js';
import { StubTribunalTranscriptGateway } from '@/tests/stubs/tribunalTranscript.stub.js';

describe('GetTribunalHearingUseCase', () => {
  it('returns null when jobId is unknown', async () => {
    const useCase = new GetTribunalHearingUseCase({
      jobSourceGateway: new StubTribunalJobSourceGateway(),
      roleSessionGateway: new StubRoleSessionGateway(),
      tokenUsageGateway: new StubTokenUsageGateway(),
      transcriptGateway: new StubTribunalTranscriptGateway(),
    });

    expect(await useCase.execute({ jobId: 'missing' })).toBeNull();
  });
});
