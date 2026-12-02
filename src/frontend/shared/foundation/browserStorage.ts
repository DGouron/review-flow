/** Port used by `*.storage.gateway.ts`: string values, never throws. */
export interface BrowserStorage {
  read(key: string): string | null;
  write(key: string, value: string): void;
  remove(key: string): void;
}
