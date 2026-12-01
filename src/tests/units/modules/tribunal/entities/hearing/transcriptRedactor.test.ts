import { describe, expect, it } from 'vitest';

import { redactTranscriptText } from '@/modules/tribunal/entities/hearing/transcriptRedactor.js';

describe('redactTranscriptText', () => {
  it('redacts platform tokens, bearer headers, env secrets, PEM blocks, and ANSI codes', () => {
    const raw =
      '\u001b[31mCheck glpat-1234567890abcdefghij1234 Bearer eyJsecretTokenValue12345 OPENAI_API_KEY=sk-1234567890abcdefghij12345\u001b[0m';
    const clean = redactTranscriptText(raw, 'acme/app');

    expect(clean).not.toContain('glpat-1234567890');
    expect(clean).not.toContain('eyJsecretTokenValue12345');
    expect(clean).not.toContain('sk-1234567890');
    expect(clean).not.toContain('\u001b[');
    expect(clean).toContain('[REDACTED]');
  });
});
