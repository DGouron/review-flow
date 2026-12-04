/// <reference types="vite/client" />
import type { TranslationDictionary } from '@/frontend/shared/foundation/translator.js';

/** SPEC-241: dashboard labels use vendor-neutral terms; provider names only come from dynamic provider values. */
const VENDOR_NAMES = /claude|anthropic/i;

/**
 * The setup wizard step that logs the Claude CLI in (server step `claude-login`, worded
 * `Authentification Claude` by the server): it names the tool it checks, not a dashboard label.
 */
const ALLOWED_LABELS: ReadonlySet<string> = new Set(['setupWizard.step.claude-login']);

const translationModules: Record<string, Record<string, unknown>> = import.meta.glob(
  '/src/frontend/**/*.translations.ts',
  { eager: true },
);

function isTranslationDictionary(value: unknown): value is TranslationDictionary {
  if (typeof value !== 'object' || value === null) return false;
  if (!('en' in value) || !('fr' in value)) return false;
  return [value.en, value.fr].every(
    (labels) =>
      typeof labels === 'object' &&
      labels !== null &&
      Object.values(labels).every((label) => typeof label === 'string'),
  );
}

const dictionaries = Object.entries(translationModules).flatMap(([path, exports]) =>
  Object.values(exports)
    .filter(isTranslationDictionary)
    .map((dictionary) => ({ path, dictionary })),
);

describe('vendor-neutral labels (SPEC-241)', () => {
  it('walks every translation dictionary of the frontend', () => {
    expect(Object.keys(translationModules).length).toBeGreaterThanOrEqual(20);
    expect(dictionaries.map(({ path }) => path)).toEqual(Object.keys(translationModules));
  });

  it('never names an AI vendor in a label, in either language', () => {
    const violations = dictionaries.flatMap(({ path, dictionary }) =>
      (['en', 'fr'] as const).flatMap((language) =>
        Object.entries(dictionary[language])
          .filter(([key, label]) => VENDOR_NAMES.test(label) && !ALLOWED_LABELS.has(key))
          .map(([key, label]) => `${path} ${language} ${key}: ${label}`),
      ),
    );

    expect(violations).toEqual([]);
  });
});
