import { z } from 'zod';

import type { SetupAnswer } from '@/frontend/modules/setupWizard/entities/setupAnswer.js';
import type {
  AnswerDelivery,
  SetupRunGateway,
} from '@/frontend/modules/setupWizard/entities/setupRun.gateway.js';
import type { SetupRun } from '@/frontend/modules/setupWizard/entities/setupRun.js';
import type { StepEvent } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import { isStepId } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';

const SETUP_ALREADY_ACTIVE_STATUS = 409;

const startedRunSchema = z.object({ runId: z.string().min(1) });

const noActiveRunSchema = z.object({ error: z.literal('no-active-run') });

const persistedStepSchema = z.object({
  status: z.enum(['succeeded', 'skipped', 'blocked', 'warning']),
  message: z.string().nullish(),
  remediation: z.string().nullish(),
});

const setupStateSchema = z.object({
  state: z.object({ steps: z.record(z.string(), persistedStepSchema) }).nullable(),
});

export class SetupRunHttpGateway implements SetupRunGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async start(): Promise<SetupRun> {
    const response = await this.httpClient.send('POST', '/api/setup/start', null);
    if (response.status === SETUP_ALREADY_ACTIVE_STATUS) {
      return { runId: startedRunSchema.parse(response.body).runId, ownership: 'observer' };
    }
    if (!response.ok) throw new Error(`Setup start failed with status ${response.status}`);
    return { runId: startedRunSchema.parse(response.body).runId, ownership: 'owner' };
  }

  async cancel(): Promise<void> {
    await this.httpClient.send('POST', '/api/setup/cancel', null);
  }

  async submitAnswer(runId: string, answer: SetupAnswer): Promise<AnswerDelivery> {
    const response = await this.httpClient.send('POST', '/api/setup/input', {
      runId,
      kind: answer.kind,
      value: answer.value,
    });
    if (response.ok) return 'accepted';
    return noActiveRunSchema.safeParse(response.body).success ? 'sessionExpired' : 'refused';
  }

  async loadPersistedProgress(): Promise<readonly StepEvent[]> {
    const response = await this.httpClient.get('/api/setup/state');
    if (!response.ok) throw new Error(`Setup state request failed with status ${response.status}`);
    const { state } = setupStateSchema.parse(response.body);
    if (state === null) return [];
    return Object.entries(state.steps).flatMap(([step, outcome]) =>
      isStepId(step)
        ? [
            {
              step,
              status: outcome.status,
              message: outcome.message ?? null,
              remediation: outcome.remediation ?? null,
            },
          ]
        : [],
    );
  }
}
