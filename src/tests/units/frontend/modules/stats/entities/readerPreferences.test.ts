import { parseTextSize } from '@/frontend/modules/stats/entities/readerPreferences.js';

describe('parseTextSize', () => {
  it('keeps a known size and reads anything else as normal', () => {
    expect(parseTextSize('large')).toBe('large');
    expect(parseTextSize('xlarge')).toBe('xlarge');
    expect(parseTextSize('huge')).toBe('normal');
    expect(parseTextSize(null)).toBe('normal');
  });
});
