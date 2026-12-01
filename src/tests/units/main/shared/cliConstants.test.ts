import { afterEach, describe, expect, it, vi } from 'vitest';

import { printHelp } from '@/main/shared/cliConstants.js';

function capturedHelp(): string {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  printHelp();
  return log.mock.calls.map((call) => call.join(' ')).join('\n');
}

describe('printHelp', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lists the guided setup command', () => {
    expect(capturedHelp()).toMatch(/^\s+setup\s+\S/m);
  });

  it('lists the version command', () => {
    expect(capturedHelp()).toMatch(/^\s+version\s+\S/m);
  });

  it('documents the setup options', () => {
    const help = capturedHelp();

    expect(help).toContain('Setup options:');
    for (const option of [
      '--path <dir>',
      '--json',
      '--force',
      '--ai',
      '-y, --yes',
      '--show-secrets',
    ]) {
      expect(help).toContain(option);
    }
  });
});
