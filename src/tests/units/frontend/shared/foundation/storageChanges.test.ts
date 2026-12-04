import type { StorageEventTarget } from '@/frontend/shared/foundation/storageChanges.js';
import { WindowStorageChanges } from '@/frontend/shared/foundation/storageChanges.js';

type StorageListener = (event: { readonly key: string | null }) => void;

class StubWindow implements StorageEventTarget {
  readonly listeners = new Set<StorageListener>();

  addEventListener(_type: 'storage', listener: StorageListener): void {
    this.listeners.add(listener);
  }

  removeEventListener(_type: 'storage', listener: StorageListener): void {
    this.listeners.delete(listener);
  }

  changeKey(key: string | null): void {
    for (const listener of this.listeners) listener({ key });
  }
}

describe('WindowStorageChanges', () => {
  it('notifies only the changes of the watched key', () => {
    const target = new StubWindow();
    const changes = new WindowStorageChanges(target);
    let notifications = 0;

    changes.onChange('reviewflow.setup.completed', () => {
      notifications += 1;
    });
    target.changeKey('review-flow-language');
    target.changeKey(null);
    target.changeKey('reviewflow.setup.completed');

    expect(notifications).toBe(1);
  });

  it('stops listening once unsubscribed', () => {
    const target = new StubWindow();
    const changes = new WindowStorageChanges(target);

    const unsubscribe = changes.onChange('reviewflow.setup.completed', () => {});
    unsubscribe();

    expect(target.listeners.size).toBe(0);
  });
});
