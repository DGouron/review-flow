import { projectSettingsFrom } from '@/frontend/modules/settings/entities/projectSettings.js';

describe('projectSettingsFrom', () => {
  it('reads a complete config', () => {
    expect(
      projectSettingsFrom({
        language: 'fr',
        defaultModel: 'opus',
        provider: 'openai',
        model: ' gpt-5 ',
        reviewSkill: 'review-back',
        reviewFollowupSkill: 'review-followup',
        externalLink: 'https://notion.so/x',
        qualityThreshold: 'B',
        maxConcurrentReviews: 4,
        maxDiffLines: 1500,
        review: { mode: 'orchestrated' },
        dormantThresholdDays: 45,
        reviewSlaHours: 48,
        reviewSlaWarningPercent: 60,
      }),
    ).toEqual({
      language: 'fr',
      defaultModel: 'opus',
      provider: 'openai',
      model: 'gpt-5',
      reviewSkill: 'review-back',
      reviewFollowupSkill: 'review-followup',
      externalLink: 'https://notion.so/x',
      qualityThreshold: 'B',
      maxConcurrentReviews: '4',
      maxDiffLines: '1500',
      reviewMode: 'orchestrated',
      dormantThresholdDays: '45',
      reviewSlaHours: '48',
      reviewSlaWarningPercent: '60',
    });
  });

  it('falls back to the legacy defaults', () => {
    expect(projectSettingsFrom({ provider: 'mistral', dormantThresholdDays: 21 })).toEqual({
      language: '',
      defaultModel: '',
      provider: 'anthropic',
      model: 'sonnet-4',
      reviewSkill: '',
      reviewFollowupSkill: '',
      externalLink: '',
      qualityThreshold: '',
      maxConcurrentReviews: '2',
      maxDiffLines: '',
      reviewMode: 'single',
      dormantThresholdDays: '30',
      reviewSlaHours: '24',
      reviewSlaWarningPercent: '75',
    });
  });

  it('takes the default model when no model is configured', () => {
    expect(projectSettingsFrom({ defaultModel: 'haiku', review: null }).model).toBe('haiku');
    expect(projectSettingsFrom({ review: { mode: null } }).reviewMode).toBe('single');
  });
});
