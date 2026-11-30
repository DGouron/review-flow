import { describe, expect, it } from 'vitest';

import { ToggleCoReviewerPairingUseCase } from '@/modules/statistics-insights/usecases/teamIntelligence/toggleCoReviewerPairing.usecase.js';
import { InMemoryTeamIntelligenceStateGateway } from '@/tests/stubs/teamIntelligenceState.stub.js';

describe('ToggleCoReviewerPairingUseCase', () => {
  it('persists and clears a co-reviewer pairing per scope', () => {
    const stateGateway = new InMemoryTeamIntelligenceStateGateway();
    const useCase = new ToggleCoReviewerPairingUseCase({
      stateGateway,
      now: () => new Date('2026-11-30T12:00:00Z'),
    });

    const added = useCase.execute({
      projectPath: '/repos/app',
      scope: 'Checkout',
      coReviewer: '@hugo',
    });
    expect(added.ok).toBe(true);
    expect(stateGateway.load('/repos/app').coReviewerPairings).toEqual({ checkout: 'hugo' });

    const removed = useCase.execute({
      projectPath: '/repos/app',
      scope: 'checkout',
      coReviewer: null,
    });
    expect(removed.ok).toBe(true);
    expect(stateGateway.load('/repos/app').coReviewerPairings).toEqual({});
  });

  it('rejects empty scope or blank coReviewer', () => {
    const stateGateway = new InMemoryTeamIntelligenceStateGateway();
    const useCase = new ToggleCoReviewerPairingUseCase({ stateGateway });

    expect(useCase.execute({ projectPath: '/repos/app', scope: '  ', coReviewer: 'hugo' }).ok).toBe(
      false,
    );
    expect(
      useCase.execute({ projectPath: '/repos/app', scope: 'checkout', coReviewer: '  ' }).ok,
    ).toBe(false);
  });
});
