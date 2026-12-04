import type { StorageArea } from '@/frontend/shared/foundation/webStorage.js';
import { WebStorage } from '@/frontend/shared/foundation/webStorage.js';

class MemoryStorageArea implements StorageArea {
  readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

class RestrictedStorageArea implements StorageArea {
  getItem(): string | null {
    throw new Error('SecurityError');
  }

  setItem(): void {
    throw new Error('QuotaExceededError');
  }

  removeItem(): void {
    throw new Error('SecurityError');
  }
}

describe('WebStorage', () => {
  it('writes, reads and removes string values', () => {
    const area = new MemoryStorageArea();
    const storage = new WebStorage(area);

    storage.write('review-flow-language', 'fr');
    const written = storage.read('review-flow-language');
    storage.remove('review-flow-language');

    expect(written).toBe('fr');
    expect(storage.read('review-flow-language')).toBeNull();
  });

  it('answers null for a missing key', () => {
    expect(new WebStorage(new MemoryStorageArea()).read('missing')).toBeNull();
  });

  it('never throws in a restricted browser', () => {
    const storage = new WebStorage(new RestrictedStorageArea());

    expect(storage.read('review-flow-language')).toBeNull();
    expect(() => storage.write('review-flow-language', 'fr')).not.toThrow();
    expect(() => storage.remove('review-flow-language')).not.toThrow();
  });
});
