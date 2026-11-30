import { describe, expect, it } from 'vitest';

import { ApplyPreventiveActionUseCase } from '@/modules/statistics-insights/usecases/teamIntelligence/applyPreventiveAction.usecase.js';
import { StubPreventiveActionFileGateway } from '@/tests/stubs/preventiveActionFile.stub.js';
import { InMemoryTeamIntelligenceStateGateway } from '@/tests/stubs/teamIntelligenceState.stub.js';

describe('ApplyPreventiveActionUseCase', () => {
  it('applies config-budget action and records pattern as applied', () => {
    const stateGateway = new InMemoryTeamIntelligenceStateGateway();
    const fileGateway = new StubPreventiveActionFileGateway();
    let updatedBudget: number | null = null;

    const useCase = new ApplyPreventiveActionUseCase({
      stateGateway,
      preventiveActionFileGateway: fileGateway,
      updateProjectMaxDiffLines: (_path, lines) => {
        updatedBudget = lines;
        return { ok: true, maxDiffLines: lines };
      },
      now: () => new Date('2026-11-30T12:00:00Z'),
    });

    const result = useCase.execute({
      projectPath: '/repos/app',
      patternId: 'oversized-pr',
      actionType: 'config-budget',
      maxDiffLines: 600,
    });

    expect(result.ok).toBe(true);
    expect(updatedBudget).toBe(600);
    expect(stateGateway.load('/repos/app').appliedPatternIds).toContain('oversized-pr');
  });

  it('applies snippet action via PreventiveActionFileGateway and records pattern as applied', () => {
    const stateGateway = new InMemoryTeamIntelligenceStateGateway();
    const fileGateway = new StubPreventiveActionFileGateway();

    const useCase = new ApplyPreventiveActionUseCase({
      stateGateway,
      preventiveActionFileGateway: fileGateway,
      updateProjectMaxDiffLines: (_path, lines) => ({ ok: true, maxDiffLines: lines }),
    });

    const result = useCase.execute({
      projectPath: '/repos/app',
      patternId: 'security',
      actionType: 'snippet',
      targetRelativePath: '.claude/rules/security.md',
      content: '# Security checklist\n',
    });

    expect(result.ok).toBe(true);
    expect(fileGateway.writes).toHaveLength(1);
    expect(stateGateway.load('/repos/app').appliedPatternIds).toContain('security');
  });
});
