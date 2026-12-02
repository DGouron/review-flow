import type { ViewTarget } from '@/frontend/shared/foundation/domSeam.js';
import type { SafeHtml } from '@/frontend/shared/foundation/html.js';

const lastHtmlByElement = new WeakMap<ViewTarget, string>();

/**
 * Writes `innerHTML` only when the markup differs from the last written value,
 * so live nodes, focus and in-flight clicks survive polling cycles.
 */
export function setHtmlIfChanged(element: ViewTarget | null, content: SafeHtml): boolean {
  if (!element) return false;
  const markup = content.toString();
  if (lastHtmlByElement.has(element)) {
    if (lastHtmlByElement.get(element) === markup) return false;
  } else if (element.innerHTML === markup) {
    lastHtmlByElement.set(element, markup);
    return false;
  }
  element.innerHTML = markup;
  lastHtmlByElement.set(element, markup);
  return true;
}
