import { describe, expect, it } from 'vitest';

import { buildEmberContext } from '@/dashboard/modules/emberContext.js';

function createTranslate() {
  return (key: string, params?: Record<string, string | number>) => {
    if (!params) return key;
    const serialized = Object.entries(params)
      .map(([param, value]) => `${param}=${value}`)
      .join(',');
    return `${key}(${serialized})`;
  };
}

const t = createTranslate();

const selection = {
  prefix: '!',
  mrNumber: 4733,
  subject: 'Migrate catalog gateway to entity layer',
  scope: 'webhook',
};

describe('buildEmberContext', () => {
  it('titles the context after the selected pull request and names the AI engine', () => {
    const context = buildEmberContext(
      { selection, projectName: 'acme-storefront', engineLabel: 'Anthropic / sonnet-4' },
      t,
    );

    expect(context.title).toBe('ember.contextLabel — !4733');
    expect(context.engine).toBe('Anthropic / sonnet-4');
  });

  it('summarises the pull request subject with its scope emphasised', () => {
    const context = buildEmberContext(
      { selection, projectName: 'acme-storefront', engineLabel: '' },
      t,
    );

    expect(context.summaryHtml).toBe(
      'Migrate catalog gateway to entity layer · <strong>webhook</strong>.',
    );
  });

  it('leaves the scope out when the pull request title has none', () => {
    const context = buildEmberContext(
      { selection: { ...selection, scope: null }, projectName: 'acme-storefront', engineLabel: '' },
      t,
    );

    expect(context.summaryHtml).toBe('Migrate catalog gateway to entity layer.');
  });

  it('offers pull request questions when one is selected', () => {
    const context = buildEmberContext(
      { selection, projectName: 'acme-storefront', engineLabel: '' },
      t,
    );

    expect(context.suggestions).toEqual(['ember.suggestion.risks', 'ember.suggestion.threads']);
  });

  it('falls back to the project and its questions without a selected pull request', () => {
    const context = buildEmberContext(
      { selection: null, projectName: 'acme-storefront', engineLabel: '' },
      t,
    );

    expect(context.title).toBe('ember.contextLabel — acme-storefront');
    expect(context.summaryHtml).toBe('ember.subtitle');
    expect(context.suggestions).toEqual([
      'ember.suggestion.oldest',
      'ember.suggestion.followups',
      'ember.suggestion.week',
    ]);
  });

  it('escapes the pull request text coming from the platform', () => {
    const context = buildEmberContext(
      {
        selection: { ...selection, subject: '<img src=x>', scope: '<b>' },
        projectName: 'acme-storefront',
        engineLabel: '',
      },
      t,
    );

    expect(context.summaryHtml).not.toContain('<img');
    expect(context.summaryHtml).toContain('&lt;img src=x&gt;');
    expect(context.summaryHtml).toContain('<strong>&lt;b&gt;</strong>');
  });
});
