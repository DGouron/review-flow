import {
  aiProviderIdSchema,
  type AiProviderId,
} from '@/modules/shared-kernel/entities/aiProvider/aiProvider.schema.js';
import { createGuard } from '@/shared/foundation/guard.base.js';

export const aiProviderGuard = createGuard<AiProviderId>(aiProviderIdSchema, 'aiProvider');
