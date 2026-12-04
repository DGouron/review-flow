import type { StatsProjectOptionViewModel } from '@/frontend/modules/stats/interface-adapters/viewModels/statsHeader.viewModel.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

function projectOptionView(option: StatsProjectOptionViewModel): SafeHtml {
  if (option.selected)
    return html`<option value="${option.value}" selected>${option.label}</option>`;
  return html`<option value="${option.value}">${option.label}</option>`;
}

export function projectOptionsView(options: readonly StatsProjectOptionViewModel[]): SafeHtml {
  return html`${options.map(projectOptionView)}`;
}

export function headerLabelView(label: string): SafeHtml {
  return html`${label}`;
}
