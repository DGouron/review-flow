import {
  tribunalHearingSnapshotSchema,
  tribunalProjectOverviewSchema,
  type TribunalHearingSnapshot,
  type TribunalProjectOverview,
} from '@/modules/tribunal/entities/hearing/hearing.schema.js';
import { createGuard } from '@/shared/foundation/guard.base.js';

export const tribunalHearingSnapshotGuard = createGuard<TribunalHearingSnapshot>(
  tribunalHearingSnapshotSchema,
  'tribunalHearingSnapshot',
);

export const tribunalProjectOverviewGuard = createGuard<TribunalProjectOverview>(
  tribunalProjectOverviewSchema,
  'tribunalProjectOverview',
);
