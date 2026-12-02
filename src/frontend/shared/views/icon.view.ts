import type { SafeHtml } from '@/frontend/shared/foundation/html.js';
import { html } from '@/frontend/shared/foundation/html.js';

/** Legacy `icon(name, className)`: a Lucide placeholder replaced by `icons.refresh()`. */
export function iconView(name: string, className = ''): SafeHtml {
  return html`<i data-lucide="${name}" class="${className}"></i>`;
}
