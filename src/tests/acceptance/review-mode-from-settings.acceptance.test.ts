import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { loadReviewOrchestrationSettings } from '@/config/projectConfig.js';
import { isOrchestratedReview } from '@/modules/claude-invocation/entities/roleSession/reviewOrchestration.js';
import { ProjectConfigFileSystemGateway } from '@/modules/cli-configuration/interface-adapters/gateways/projectConfig.fileSystem.gateway.js';
import { UpdateProjectConfigUseCase } from '@/modules/cli-configuration/usecases/projectConfig/updateProjectConfig.usecase.js';

const configFile = {
  github: false,
  gitlab: true,
  defaultModel: 'opus',
  reviewSkill: 'review-front',
  reviewFollowupSkill: 'review-followup',
  language: 'fr',
  retentionDays: 30,
  agents: [{ name: 'security', displayName: 'Security' }],
  externalLink: 'https://notion.so/team',
  qualityThreshold: 'B',
  maxConcurrentReviews: 3,
  maxDiffLines: 2000,
  review: {
    orchestratedTimeoutMinutes: 60,
    roleTimeoutMinutes: 20,
    roles: { 'lot:bugs': { model: 'sonnet' } },
  },
};

describe('Review mode switched from the project settings', () => {
  let projectPath: string;
  let configPath: string;

  beforeEach(() => {
    projectPath = mkdtempSync(join(tmpdir(), 'review-mode-settings-'));
    mkdirSync(join(projectPath, '.claude', 'reviews'), { recursive: true });
    configPath = join(projectPath, '.claude', 'reviews', 'config.json');
    writeFileSync(configPath, JSON.stringify(configFile, null, 2));
  });

  afterEach(() => {
    rmSync(projectPath, { recursive: true, force: true });
  });

  it('writes review.mode and keeps every other key of the config file', () => {
    const usecase = new UpdateProjectConfigUseCase(new ProjectConfigFileSystemGateway());

    const result = usecase.execute({
      path: projectPath,
      patch: { review: { mode: 'orchestrated' } },
    });

    expect(result.status).toBe('success');
    expect(JSON.parse(readFileSync(configPath, 'utf-8'))).toEqual({
      ...configFile,
      review: { ...configFile.review, mode: 'orchestrated' },
    });
  });

  it('is what the next review job reads from disk', () => {
    const usecase = new UpdateProjectConfigUseCase(new ProjectConfigFileSystemGateway());

    usecase.execute({ path: projectPath, patch: { review: { mode: 'orchestrated' } } });

    expect(isOrchestratedReview(loadReviewOrchestrationSettings(projectPath), 'review')).toBe(true);
  });
});
