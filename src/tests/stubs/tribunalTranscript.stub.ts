import type { ReviewRole } from '@/modules/claude-invocation/entities/roleSession/reviewRole.js';
import type {
  TranscriptMessageEntry,
  TribunalTranscriptGateway,
} from '@/modules/tribunal/entities/hearing/tribunalTranscript.gateway.js';

export class StubTribunalTranscriptGateway implements TribunalTranscriptGateway {
  private readonly entriesBySession = new Map<string, TranscriptMessageEntry[]>();

  setEntries(sessionId: string, entries: TranscriptMessageEntry[]): void {
    this.entriesBySession.set(sessionId, [...entries]);
  }

  async readSessionEntries(input: {
    sessionId: string;
    cwd: string;
    role: ReviewRole;
  }): Promise<TranscriptMessageEntry[]> {
    return [...(this.entriesBySession.get(input.sessionId) ?? [])];
  }
}
