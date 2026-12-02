import type { BrowserStorage } from '@/frontend/shared/foundation/browserStorage.js';
import type { StorageChanges } from '@/frontend/shared/foundation/storageChanges.js';

export class MemoryBrowserStorage implements BrowserStorage {
  readonly values = new Map<string, string>();

  read(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  write(key: string, value: string): void {
    this.values.set(key, value);
  }

  remove(key: string): void {
    this.values.delete(key);
  }
}

/** Stands for the `storage` events another tab triggers. */
export class FakeStorageChanges implements StorageChanges {
  private readonly listeners = new Map<string, Set<() => void>>();

  onChange(key: string, listener: () => void): () => void {
    const listenersOfKey = this.listeners.get(key) ?? new Set<() => void>();
    listenersOfKey.add(listener);
    this.listeners.set(key, listenersOfKey);
    return () => listenersOfKey.delete(listener);
  }

  changeFromAnotherTab(key: string): void {
    for (const listener of this.listeners.get(key) ?? []) listener();
  }

  listenerCount(key: string): number {
    return this.listeners.get(key)?.size ?? 0;
  }
}
