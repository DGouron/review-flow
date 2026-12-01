import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

import {
  isReviewRole,
  REVIEW_ROLES,
  type ReviewRole,
} from '@/modules/claude-invocation/entities/roleSession/reviewRole.js';
import { claudeProjectFolderOf } from '@/modules/claude-invocation/interface-adapters/gateways/claudeProjectFolder.js';
import type { HearingEventTag } from '@/modules/tribunal/entities/hearing/hearing.schema.js';
import type {
  TranscriptMessageEntry,
  TribunalTranscriptGateway,
} from '@/modules/tribunal/entities/hearing/tribunalTranscript.gateway.js';

const LOT_ROLES: ReviewRole[] = ['lot:bugs', 'lot:architecture', 'lot:lisibilite', 'lot:tests'];

function tagForRole(role: ReviewRole): HearingEventTag {
  if (role === 'greffe') return 'DISPATCH';
  if (role === 'lot:bugs') return 'BLOCKER';
  if (role === 'lot:architecture') return 'ARCHITECTURE';
  if (role === 'lot:lisibilite') return 'CLEAN_CODE';
  if (role === 'lot:tests') return 'TESTS';
  if (role === 'contradiction') return 'OBJECTION';
  return 'VERDICT';
}

function resolveRecipients(rawTarget: unknown, sender: ReviewRole): ReviewRole[] {
  if (typeof rawTarget === 'string') {
    const found = REVIEW_ROLES.find((role) => rawTarget.includes(role));
    if (found) return [found];
  }
  if (sender === 'greffe') return [...LOT_ROLES];
  if (sender === 'arbitre') return ['greffe'];
  return ['greffe'];
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export class TribunalTranscriptFileSystemGateway implements TribunalTranscriptGateway {
  constructor(private readonly homeDirectory: string = homedir()) {}

  async readSessionEntries(input: {
    sessionId: string;
    cwd: string;
    role: ReviewRole;
  }): Promise<TranscriptMessageEntry[]> {
    const transcriptPath = this.resolveTranscriptPath(input.sessionId, input.cwd);
    if (transcriptPath === null || !existsSync(transcriptPath)) {
      return [];
    }

    let lines: string[];
    try {
      lines = readFileSync(transcriptPath, 'utf-8').split('\n');
    } catch {
      return [];
    }

    const entries: TranscriptMessageEntry[] = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.length === 0) continue;
      let parsed: unknown;
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        continue;
      }
      if (!isPlainRecord(parsed) || parsed.type !== 'assistant') continue;
      const timestamp =
        typeof parsed.timestamp === 'string' ? parsed.timestamp : new Date(0).toISOString();
      const message = isPlainRecord(parsed.message) ? parsed.message : null;
      const content = message && Array.isArray(message.content) ? message.content : [];

      for (const block of content) {
        if (!isPlainRecord(block)) continue;
        if (
          block.type === 'tool_use' &&
          block.name === 'SendMessage' &&
          isPlainRecord(block.input)
        ) {
          const text = typeof block.input.message === 'string' ? block.input.message.trim() : '';
          if (text.length === 0) continue;
          entries.push({
            timestamp,
            role: input.role,
            recipients: resolveRecipients(block.input.to ?? block.input.recipient, input.role),
            tag: tagForRole(input.role),
            text,
          });
        } else if (
          block.type === 'tool_use' &&
          block.name === 'launch_role_session' &&
          isPlainRecord(block.input)
        ) {
          const targetRole = isReviewRole(block.input.role) ? block.input.role : null;
          entries.push({
            timestamp,
            role: input.role,
            recipients: targetRole ? [targetRole] : [...LOT_ROLES],
            tag: 'DISPATCH',
            text: `Session lancée pour ${targetRole ?? 'lot'}.`,
          });
        } else if (block.type === 'text' && typeof block.text === 'string') {
          const text = block.text.trim();
          if (text.length >= 12) {
            entries.push({
              timestamp,
              role: input.role,
              recipients: resolveRecipients(null, input.role),
              tag: tagForRole(input.role),
              text,
            });
          }
        }
      }
    }
    return entries;
  }

  private resolveTranscriptPath(sessionId: string, cwd: string): string | null {
    const stateFile = join(this.homeDirectory, '.claude', 'jobs', sessionId, 'state.json');
    let fullSessionId = sessionId;
    if (existsSync(stateFile)) {
      try {
        const raw: unknown = JSON.parse(readFileSync(stateFile, 'utf-8'));
        if (isPlainRecord(raw) && typeof raw.sessionId === 'string' && raw.sessionId.length > 0) {
          fullSessionId = raw.sessionId;
        }
      } catch {
        // fall through to direct sessionId
      }
    }
    const folder = claudeProjectFolderOf(cwd);
    const candidate = join(
      this.homeDirectory,
      '.claude',
      'projects',
      folder,
      `${fullSessionId}.jsonl`,
    );
    return existsSync(candidate) ? candidate : null;
  }
}
