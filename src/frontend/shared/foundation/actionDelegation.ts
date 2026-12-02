import type {
  ActionElement,
  ActionRoot,
  DelegatedEvent,
} from '@/frontend/shared/foundation/domSeam.js';

export type ActionHandler = (element: ActionElement, event: DelegatedEvent) => void;

function isActionElement(candidate: unknown): candidate is ActionElement {
  return (
    typeof candidate === 'object' &&
    candidate !== null &&
    'dataset' in candidate &&
    typeof candidate.dataset === 'object' &&
    candidate.dataset !== null
  );
}

function closestActionElement(target: unknown): ActionElement | null {
  if (typeof target !== 'object' || target === null) return null;
  if (!('closest' in target) || typeof target.closest !== 'function') return null;
  const candidate: unknown = target.closest('[data-action]');
  return isActionElement(candidate) ? candidate : null;
}

/**
 * Replaces `window.X` globals and inline handlers: one listener on `root` routes each event
 * to the handler named by the closest `data-action` attribute. Returns the unbind function.
 */
export function delegateActions(
  root: ActionRoot,
  eventType: string,
  handlers: Readonly<Record<string, ActionHandler>>,
): () => void {
  const listener = (event: DelegatedEvent): void => {
    const element = closestActionElement(event.target);
    const action = element?.dataset.action;
    if (!element || !action || !Object.hasOwn(handlers, action)) return;
    handlers[action](element, event);
  };
  root.addEventListener(eventType, listener);
  return () => root.removeEventListener(eventType, listener);
}
