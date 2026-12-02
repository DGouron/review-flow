import type { BrowserStorage } from '@/frontend/shared/foundation/browserStorage.js';

/** The part of `localStorage` / `sessionStorage` this adapter relies on. */
export interface StorageArea {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Restricted browsers (private mode, blocked cookies) throw on access: reads answer null, writes are dropped. */
export class WebStorage implements BrowserStorage {
  constructor(private readonly area: StorageArea) {}

  read(key: string): string | null {
    try {
      return this.area.getItem(key);
    } catch {
      return null;
    }
  }

  write(key: string, value: string): void {
    try {
      this.area.setItem(key, value);
    } catch {
      return;
    }
  }

  remove(key: string): void {
    try {
      this.area.removeItem(key);
    } catch {
      return;
    }
  }
}
