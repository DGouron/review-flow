/** Port: changes of a `localStorage` key made by another tab of the same origin. */
export interface StorageChanges {
  onChange(key: string, listener: () => void): () => void;
}

type StorageListener = (event: { readonly key: string | null }) => void;

/** The part of `window` this adapter relies on. */
export type StorageEventTarget = {
  addEventListener(type: 'storage', listener: StorageListener): void;
  removeEventListener(type: 'storage', listener: StorageListener): void;
};

export class WindowStorageChanges implements StorageChanges {
  constructor(private readonly target: StorageEventTarget) {}

  onChange(key: string, listener: () => void): () => void {
    const handleStorage: StorageListener = (event) => {
      if (event.key === key) listener();
    };
    this.target.addEventListener('storage', handleStorage);
    return () => this.target.removeEventListener('storage', handleStorage);
  }
}
