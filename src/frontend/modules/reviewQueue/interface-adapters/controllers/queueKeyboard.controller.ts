import type { QueueKeyboardContext } from '@/frontend/modules/reviewQueue/entities/queueKeyboard.js';
import { resolveQueueShortcut } from '@/frontend/modules/reviewQueue/entities/queueKeyboard.js';
import type { QueueFocus } from '@/frontend/modules/reviewQueue/interface-adapters/controllers/queueElements.controller.js';
import {
  hasModifierKey,
  isEditableTarget,
} from '@/frontend/modules/reviewQueue/interface-adapters/controllers/queueElements.controller.js';
import type { ActionRoot, DelegatedEvent } from '@/frontend/shared/foundation/domSeam.js';
import { keyOf } from '@/frontend/shared/shell/shellElement.js';

/** What the keyboard asks of the queue it drives. */
export interface QueueKeyboardTarget {
  context(): Omit<QueueKeyboardContext, 'modalOpen'>;
  moveCursor(rowId: string): void;
  toggleCheck(rowId: string): void;
  openDetails(rowId: string): void;
}

/** The queue shortcuts `j` / `k` / `x` / `Enter` / `/` / `Escape` (legacy keydown listener, SPEC-239). */
export class QueueKeyboardController {
  constructor(
    private readonly focus: QueueFocus,
    private readonly target: QueueKeyboardTarget,
  ) {}

  mount(page: ActionRoot): () => void {
    const onKeyDown = (event: DelegatedEvent): void => this.handle(event);
    page.addEventListener('keydown', onKeyDown);
    return () => page.removeEventListener('keydown', onKeyDown);
  }

  private handle(event: DelegatedEvent): void {
    const key = keyOf(event);
    if (key === null) return;
    const shortcut = resolveQueueShortcut(
      { key, withModifier: hasModifierKey(event), inEditableField: isEditableTarget(event.target) },
      { ...this.target.context(), modalOpen: this.focus.isModalOpen() },
    );
    if (shortcut === null) return;
    if (shortcut.type === 'leave-field') {
      this.focus.leaveField();
      return;
    }
    event.preventDefault();
    if (shortcut.type === 'focus-search') this.focus.focusSearch();
    else if (shortcut.type === 'move-cursor') this.target.moveCursor(shortcut.rowId);
    else if (shortcut.type === 'toggle-check') this.target.toggleCheck(shortcut.rowId);
    else this.target.openDetails(shortcut.rowId);
  }
}
