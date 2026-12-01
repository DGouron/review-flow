import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { claudeProjectFolderOf } from '@/modules/claude-invocation/interface-adapters/gateways/claudeProjectFolder.js';
import { TribunalTranscriptFileSystemGateway } from '@/modules/tribunal/interface-adapters/gateways/tribunalTranscript.fileSystem.gateway.js';

describe('TribunalTranscriptFileSystemGateway', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('extracts SendMessage tool_use blocks and ignores raw tool_result dumps', async () => {
    const home = mkdtempSync(join(tmpdir(), 'tribunal-transcript-'));
    tempDirs.push(home);
    const cwd = '/repos/acme-app';
    const folder = claudeProjectFolderOf(cwd);
    const dir = join(home, '.claude', 'projects', folder);
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, 'sess-1.jsonl'),
      [
        JSON.stringify({
          type: 'assistant',
          timestamp: '2026-11-30T12:01:00Z',
          message: {
            content: [
              {
                type: 'tool_use',
                name: 'SendMessage',
                input: { to: 'greffe', message: 'Null dereference found in checkout.' },
              },
              { type: 'tool_result', content: 'HUGE RAW STDOUT DUMP' },
            ],
          },
        }),
      ].join('\n'),
      'utf-8',
    );

    const gateway = new TribunalTranscriptFileSystemGateway(home);
    const entries = await gateway.readSessionEntries({
      sessionId: 'sess-1',
      cwd,
      role: 'lot:bugs',
    });

    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      role: 'lot:bugs',
      recipients: ['greffe'],
      tag: 'BLOCKER',
      text: 'Null dereference found in checkout.',
    });
  });
});
