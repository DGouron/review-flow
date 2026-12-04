import { z } from 'zod';

import { sessionIdSchema } from '@/modules/claude-invocation/entities/claudeSession/claudeSession.schema.js';
import { recordedReviewRoleSchema } from '@/modules/claude-invocation/entities/roleSession/reviewRole.js';

export const roleSessionRecordSchema = z.object({
  sessionId: sessionIdSchema,
  role: recordedReviewRoleSchema,
  launchedAt: z.string().min(1),
  /** The dashboard audits a lot runs: ReviewFlow completes them once the lot has answered. */
  audits: z.array(z.string().min(1)).default([]),
});

export type RoleSessionRecord = z.infer<typeof roleSessionRecordSchema>;
