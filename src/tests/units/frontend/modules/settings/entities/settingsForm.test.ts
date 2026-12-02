import type { SettingsFormValues } from '@/frontend/modules/settings/entities/settingsForm.js';
import {
  projectConfigPatch,
  settingsFormProblem,
} from '@/frontend/modules/settings/entities/settingsForm.js';

const VALID: SettingsFormValues = {
  provider: 'anthropic',
  model: 'sonnet-4',
  externalLink: '',
  qualityThreshold: 'B',
  maxConcurrentReviews: '3',
  maxDiffLines: '800',
  reviewMode: 'single',
  dormantThresholdDays: '45',
  reviewSlaHours: '48',
  reviewSlaWarningPercent: '80',
};

describe('settings form', () => {
  it('accepts a valid form', () => {
    expect(settingsFormProblem(VALID)).toBeNull();
  });

  it.each([
    [{ provider: 'mistral' }, 'unsupportedProvider'],
    [{ model: 'gpt-5' }, 'invalidModel'],
    [{ externalLink: 'http://wiki' }, 'externalLinkNotHttps'],
    [{ externalLink: 'javascript:alert(1)' }, 'externalLinkInvalid'],
    [{ qualityThreshold: 'F' }, 'qualityThreshold'],
    [{ maxConcurrentReviews: '' }, 'maxConcurrentRequired'],
    [{ maxConcurrentReviews: '2.5' }, 'maxConcurrentNotInteger'],
    [{ maxConcurrentReviews: '11' }, 'maxConcurrentOutOfRange'],
    [{ maxDiffLines: '0' }, 'maxDiffLines'],
    [{ maxDiffLines: 'many' }, 'maxDiffLines'],
    [{ dormantThresholdDays: '21' }, 'dormantThreshold'],
    [{ reviewSlaHours: '3' }, 'reviewSlaHours'],
    [{ reviewSlaHours: 'soon' }, 'reviewSlaHours'],
    [{ reviewSlaWarningPercent: '95' }, 'reviewSlaWarningPercent'],
    [{ reviewSlaWarningPercent: 'x' }, 'reviewSlaWarningPercent'],
  ])('refuses %o with %s', (change, problem) => {
    expect(settingsFormProblem({ ...VALID, ...change })).toBe(problem);
  });

  it('reports the first problem in the legacy order', () => {
    expect(settingsFormProblem({ ...VALID, externalLink: 'http://x', reviewSlaHours: '1' })).toBe(
      'externalLinkNotHttps',
    );
  });

  it('accepts blank optional fields and a form without engine fields', () => {
    expect(
      settingsFormProblem({
        maxConcurrentReviews: '1',
        reviewSlaHours: ' ',
        reviewSlaWarningPercent: '',
      }),
    ).toBeNull();
  });

  it('sends numbers, nulls for blanks and the review mode', () => {
    expect(
      projectConfigPatch({
        ...VALID,
        qualityThreshold: '',
        maxDiffLines: '',
        reviewSlaHours: '',
        reviewSlaWarningPercent: '',
      }),
    ).toEqual({
      provider: 'anthropic',
      model: 'sonnet-4',
      externalLink: '',
      qualityThreshold: null,
      maxConcurrentReviews: 3,
      maxDiffLines: null,
      dormantThresholdDays: 45,
      reviewSlaHours: null,
      reviewSlaWarningPercent: null,
      review: { mode: 'single' },
    });
  });

  it('keeps a chosen grade and sends no review mode when the form has none', () => {
    const { reviewMode: _reviewMode, ...withoutMode } = VALID;

    expect(projectConfigPatch(withoutMode)).toMatchObject({
      qualityThreshold: 'B',
      maxDiffLines: 800,
      reviewSlaHours: 48,
      review: {},
    });
  });
});
