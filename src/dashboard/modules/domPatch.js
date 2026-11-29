/** @type {WeakMap<{ innerHTML: string }, string>} */
const lastHtmlByElement = new WeakMap();

/**
 * Updates element.innerHTML only when the target markup differs from the last written value.
 * Preserves live DOM nodes, focus, and in-flight pointer clicks across polling cycles.
 *
 * @param {{ innerHTML: string } | null | undefined} element
 * @param {string} html
 * @returns {boolean}
 */
export function setHtmlIfChanged(element, html) {
  if (!element) return false;
  if (lastHtmlByElement.has(element)) {
    if (lastHtmlByElement.get(element) === html) return false;
  } else if (element.innerHTML === html) {
    lastHtmlByElement.set(element, html);
    return false;
  }
  element.innerHTML = html;
  lastHtmlByElement.set(element, html);
  return true;
}
