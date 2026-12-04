import { formatBytes } from '@/frontend/shared/format/byteSize.js';

describe('formatBytes', () => {
  it('shows a dash without a size', () => {
    expect(formatBytes(null)).toBe('—');
  });

  it('keeps bytes below one kilobyte', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1023)).toBe('1023 B');
  });

  it('reads kilobytes and megabytes with one decimal, gigabytes with two', () => {
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(780_976_128)).toBe('744.8 MB');
    expect(formatBytes(2 * 1024 ** 3)).toBe('2.00 GB');
  });
});
