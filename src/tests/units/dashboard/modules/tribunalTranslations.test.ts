import { describe, expect, it } from 'vitest';

import { tribunalTranslations } from '@/dashboard/modules/tribunalTranslations.js';

describe('tribunalTranslations', () => {
  it('maintains strict EN/FR key parity and zero hardcoded Claude strings', () => {
    const enKeys = Object.keys(tribunalTranslations.en).sort();
    const frKeys = Object.keys(tribunalTranslations.fr).sort();
    expect(enKeys).toEqual(frKeys);

    const allValues = [
      ...Object.values(tribunalTranslations.en),
      ...Object.values(tribunalTranslations.fr),
    ].join('\n');
    expect(allValues).not.toMatch(/claude/i);
  });
});
