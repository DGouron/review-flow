import type { ReviewRole } from '@/modules/claude-invocation/entities/roleSession/reviewRole.js';
import type { HearingEventTag } from '@/modules/tribunal/entities/hearing/hearing.schema.js';

export type TranscriptMessageEntry = {
  timestamp: string;
  role: ReviewRole;
  recipients: ReviewRole[];
  tag: HearingEventTag;
  text: string;
};

export interface TribunalTranscriptGateway {
  readSessionEntries(input: {
    sessionId: string;
    cwd: string;
    role: ReviewRole;
  }): Promise<TranscriptMessageEntry[]>;
}
