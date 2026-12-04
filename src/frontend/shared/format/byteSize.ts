const MISSING_SIZE = '—';
const BYTES_PER_UNIT = 1024;

/** Legacy `formatBytes`: `—` without a value, `B`, then `KB` and `MB` with one decimal, `GB` with two. */
export function formatBytes(bytes: number | null): string {
  if (bytes === null) return MISSING_SIZE;
  if (bytes < BYTES_PER_UNIT) return `${bytes} B`;
  const kilobytes = bytes / BYTES_PER_UNIT;
  if (kilobytes < BYTES_PER_UNIT) return `${kilobytes.toFixed(1)} KB`;
  const megabytes = kilobytes / BYTES_PER_UNIT;
  if (megabytes < BYTES_PER_UNIT) return `${megabytes.toFixed(1)} MB`;
  return `${(megabytes / BYTES_PER_UNIT).toFixed(2)} GB`;
}
