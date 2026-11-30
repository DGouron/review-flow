import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { FileSystemPreventiveActionFileGateway } from '@/modules/statistics-insights/interface-adapters/gateways/fileSystem/preventiveActionFile.fileSystem.gateway.js';

describe('FileSystemPreventiveActionFileGateway', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('writes confined Markdown snippets inside whitelisted directories', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ti-snippet-'));
    tempDirs.push(dir);
    const gateway = new FileSystemPreventiveActionFileGateway();

    const result = gateway.writeSnippet(dir, '.claude/rules/preventive-security.md', '# Rule\n');
    expect(result).toEqual({
      ok: true,
      writtenRelativePath: '.claude/rules/preventive-security.md',
    });
    expect(readFileSync(join(dir, '.claude/rules/preventive-security.md'), 'utf-8')).toBe(
      '# Rule\n',
    );
  });

  it('rejects path traversal, absolute paths, non-whitelisted folders, and CODEOWNERS', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ti-snippet-reject-'));
    tempDirs.push(dir);
    const gateway = new FileSystemPreventiveActionFileGateway();

    expect(gateway.writeSnippet(dir, '../escape.md', 'x').ok).toBe(false);
    expect(gateway.writeSnippet(dir, '/etc/passwd', 'x').ok).toBe(false);
    expect(gateway.writeSnippet(dir, '.github/CODEOWNERS', '* @alice').ok).toBe(false);
    expect(gateway.writeSnippet(dir, 'src/hack.ts', 'x').ok).toBe(false);
  });
});
