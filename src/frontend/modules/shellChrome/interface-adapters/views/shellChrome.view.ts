import type {
  LanguageToggleViewModel,
  TextSizeToggleViewModel,
} from '@/frontend/modules/shellChrome/interface-adapters/viewModels/shellChrome.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

export function languageToggleView(viewModel: LanguageToggleViewModel): SafeHtml {
  return html`<button type="button" class="pill pill-toggle language-toggle" data-action="toggle-language" aria-label="${viewModel.label}" title="${viewModel.label}" aria-pressed="${viewModel.pressed}"><span class="${viewModel.frenchClassName}">FR</span><span class="pill-sep" aria-hidden="true">/</span><span class="${viewModel.englishClassName}">EN</span></button>`;
}

export function textSizeToggleView(viewModel: TextSizeToggleViewModel): SafeHtml {
  return html`<button type="button" class="pill pill-toggle text-size-toggle" data-action="cycle-text-size" data-text-size="${viewModel.size}" aria-label="${viewModel.title}" title="${viewModel.title}"><span class="text-size-glyph" aria-hidden="true"><span class="text-size-glyph-small">a</span>/<span class="text-size-glyph-large">A</span></span><span class="mono pill-hint">${viewModel.percent}%</span></button>`;
}
