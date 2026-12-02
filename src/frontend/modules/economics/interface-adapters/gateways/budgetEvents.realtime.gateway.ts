import { z } from 'zod';

import type { BudgetExceeded, BudgetStatus } from '@/frontend/modules/economics/entities/budget.js';
import type { BudgetEventsGateway } from '@/frontend/modules/economics/entities/economics.gateway.js';
import { budgetStatusSchema } from '@/frontend/modules/economics/interface-adapters/gateways/budget.http.gateway.js';
import type { RealtimeClient } from '@/frontend/shared/foundation/realtimeClient.js';

const budgetExceededSchema = z.object({
  mrNumber: z.number(),
  limitUsd: z.number(),
  consumedUsd: z.number(),
});

/** Realtime `budget-status` / `budget-exceeded` (`websocket.ts`); a message without valid `data` is ignored. */
export class BudgetEventsRealtimeGateway implements BudgetEventsGateway {
  constructor(private readonly realtimeClient: RealtimeClient) {}

  onStatus(listener: (status: BudgetStatus) => void): () => void {
    return this.realtimeClient.subscribe('budget-status', (message) => {
      const status = budgetStatusSchema.safeParse(message.data);
      if (status.success) listener(status.data);
    });
  }

  onExceeded(listener: (exceeded: BudgetExceeded) => void): () => void {
    return this.realtimeClient.subscribe('budget-exceeded', (message) => {
      const exceeded = budgetExceededSchema.safeParse(message.data);
      if (exceeded.success) listener(exceeded.data);
    });
  }
}
