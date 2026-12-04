import {
  languageToggleView,
  textSizeToggleView,
} from '@/frontend/modules/shellChrome/interface-adapters/views/shellChrome.view.js';

describe('shellChrome views', () => {
  it('renders the legacy language toggle', () => {
    expect(
      languageToggleView({
        label: 'Switch language (FR / EN)',
        pressed: 'false',
        frenchClassName: 'mono',
        englishClassName: 'mono is-active',
      }).toString(),
    ).toBe(
      '<button type="button" class="pill pill-toggle language-toggle" data-action="toggle-language" aria-label="Switch language (FR / EN)" title="Switch language (FR / EN)" aria-pressed="false"><span class="mono">FR</span><span class="pill-sep" aria-hidden="true">/</span><span class="mono is-active">EN</span></button>',
    );
  });

  it('renders the legacy text size toggle', () => {
    expect(
      textSizeToggleView({
        size: 'large',
        percent: 115,
        title: 'Text size: Large (115%)',
      }).toString(),
    ).toBe(
      '<button type="button" class="pill pill-toggle text-size-toggle" data-action="cycle-text-size" data-text-size="large" aria-label="Text size: Large (115%)" title="Text size: Large (115%)"><span class="text-size-glyph" aria-hidden="true"><span class="text-size-glyph-small">a</span>/<span class="text-size-glyph-large">A</span></span><span class="mono pill-hint">115%</span></button>',
    );
  });
});
