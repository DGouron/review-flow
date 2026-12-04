import { formatTokenCount } from '@/frontend/shared/format/tokenCount.js';

describe('formatTokenCount', () => {
  it('keeps a count under a thousand as is', () => {
    expect(formatTokenCount(0)).toBe('0');
    expect(formatTokenCount(999)).toBe('999');
  });

  it('shortens thousands with a k', () => {
    expect(formatTokenCount(1_000)).toBe('1.0k');
    expect(formatTokenCount(12_345)).toBe('12.3k');
  });

  it('shortens millions with an m', () => {
    expect(formatTokenCount(1_500_000)).toBe('1.5m');
  });
});
