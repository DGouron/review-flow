import { afterEach, describe, expect, it, vi } from 'vitest';

import { setLanguage, t } from '@/dashboard/modules/i18n.js';
import {
  DEFAULT_QUEUE_DENSITY,
  nextTextSize,
  normalizeLanguage,
  normalizeQueueDensity,
  normalizeTextSize,
  readLanguage,
  readQueueDensity,
  readTextSize,
  renderLanguageToggleHtml,
  renderTextSizeToggleHtml,
  resolveLanguage,
  textSizePercentOf,
  toggleLanguageValue,
  writeLanguage,
  writeQueueDensity,
  writeTextSize,
} from '@/dashboard/modules/shellPreferences.js';

describe('shellPreferences module', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    setLanguage('en');
  });

  it('normalizes and toggles FR / EN language safely', () => {
    expect(normalizeLanguage('fr')).toBe('fr');
    expect(normalizeLanguage('en')).toBe('en');
    expect(normalizeLanguage('de')).toBeNull();
    expect(toggleLanguageValue('fr')).toBe('en');
    expect(toggleLanguageValue('en')).toBe('fr');
  });

  it('cycles a/A accessibility text sizes and exposes 100 / 115 / 130 percentages', () => {
    expect(normalizeTextSize('invalid')).toBe('normal');
    expect(nextTextSize('normal')).toBe('large');
    expect(nextTextSize('large')).toBe('xlarge');
    expect(nextTextSize('xlarge')).toBe('normal');
    expect(textSizePercentOf('normal')).toBe(100);
    expect(textSizePercentOf('large')).toBe(115);
    expect(textSizePercentOf('xlarge')).toBe(130);
  });

  it('normalizes queue density with compact default', () => {
    expect(DEFAULT_QUEUE_DENSITY).toBe('compact');
    expect(normalizeQueueDensity('comfortable')).toBe('comfortable');
    expect(normalizeQueueDensity('other')).toBe('compact');
  });

  it('persists preferences to localStorage and falls back gracefully when storage throws', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    });

    writeLanguage('fr');
    writeTextSize('xlarge');
    writeQueueDensity('comfortable');

    expect(readLanguage()).toBe('fr');
    expect(readTextSize()).toBe('xlarge');
    expect(readQueueDensity()).toBe('comfortable');

    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    expect(() => writeLanguage('en')).not.toThrow();
    expect(() => writeTextSize('large')).not.toThrow();
    expect(() => writeQueueDensity('compact')).not.toThrow();
    expect(readLanguage()).toBeNull();
    expect(readTextSize()).toBe('normal');
    expect(readQueueDensity()).toBe('compact');
  });

  it('renders header FR/EN and a/A toggle controls', () => {
    setLanguage('fr');
    const langHtml = renderLanguageToggleHtml('fr', t);
    expect(langHtml).toContain('data-action="toggle-language"');
    expect(langHtml).toContain('aria-pressed="true"');

    const sizeHtml = renderTextSizeToggleHtml('large', t);
    expect(sizeHtml).toContain('data-action="cycle-text-size"');
    expect(sizeHtml).toContain(
      '<span class="text-size-glyph" aria-hidden="true"><span class="text-size-glyph-small">a</span>/<span class="text-size-glyph-large">A</span></span>',
    );
    expect(sizeHtml).toContain('115%');
  });
});

describe('resolveLanguage', () => {
  function stubStoredLanguage(stored: string | null): Map<string, string> {
    const store = new Map<string, string>();
    if (stored !== null) store.set('review-flow-language', stored);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    });
    return store;
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('lets the server language win over the browser copy and refreshes that copy', () => {
    const store = stubStoredLanguage('fr');

    expect(resolveLanguage('en')).toBe('en');
    expect(store.get('review-flow-language')).toBe('en');
  });

  it('falls back to the browser copy when the server gives no usable language', () => {
    stubStoredLanguage('fr');

    expect(resolveLanguage(undefined)).toBe('fr');
    expect(resolveLanguage('de')).toBe('fr');
  });

  it('returns null when neither the server nor the browser knows the language', () => {
    stubStoredLanguage(null);

    expect(resolveLanguage(null)).toBeNull();
  });
});
