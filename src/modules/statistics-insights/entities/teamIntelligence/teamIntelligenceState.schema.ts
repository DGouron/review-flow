import { z } from 'zod';

export const teamIntelligenceStateSchema = z.object({
  coReviewerPairings: z.record(z.string(), z.string()),
  appliedPatternIds: z.array(z.string()),
  updatedAt: z.string(),
});
