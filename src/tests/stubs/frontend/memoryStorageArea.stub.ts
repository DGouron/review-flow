import type { StorageArea } from '@/frontend/shared/foundation/webStorage.js';

/** `localStorage` stand-in kept in memory. */
export class MemoryStorageArea implements StorageArea {
  readonly items = new Map<string, string>();

  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }

  removeItem(key: string): void {
    this.items.delete(key);
  }
}
