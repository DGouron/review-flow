import { z } from 'zod';

import type { SetupRunEvent } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import { STEP_IDS } from '@/frontend/modules/setupWizard/entities/setupRunEvent.js';
import type {
  SetupRunEventsGateway,
  SetupRunEventsListener,
} from '@/frontend/modules/setupWizard/entities/setupRunEvents.gateway.js';
import type { EventStreamClient } from '@/frontend/shared/foundation/eventStream.js';

const stepIdSchema = z.enum(STEP_IDS);

const optionalText = z
  .string()
  .nullish()
  .transform((text) => text ?? null);

/** Mirrors the server `wizardStreamEvent.schema.ts`; fields the page does not read are dropped. */
const setupRunEventSchema = z.union([
  z.object({
    step: stepIdSchema,
    status: z.enum(['in_progress', 'succeeded', 'skipped', 'blocked', 'warning']),
    message: optionalText,
    remediation: optionalText,
  }),
  z.object({
    step: stepIdSchema,
    status: z.literal('awaiting_input'),
    prompt: z.string(),
    kind: z.enum(['text', 'confirm', 'choice', 'multiSelect']),
    options: z.array(z.object({ label: z.string(), value: z.string() })),
    defaultValue: optionalText,
  }),
  z.object({
    step: z.literal('instructions'),
    status: z.literal('info'),
    lines: z.array(z.string()),
  }),
  z.object({ step: z.literal('warning'), status: z.literal('warning'), message: z.string() }),
  z.object({
    step: z.literal('resume'),
    status: z.literal('resumed'),
    resumeAt: stepIdSchema,
    position: z.number(),
    total: z.number(),
  }),
  z.object({ step: z.literal('done'), status: z.literal('completed') }),
]);

function parseEvent(data: string): SetupRunEvent | null {
  try {
    const result = setupRunEventSchema.safeParse(JSON.parse(data));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export class SetupRunEventsRealtimeGateway implements SetupRunEventsGateway {
  constructor(private readonly eventStreamClient: EventStreamClient) {}

  follow(runId: string, listener: SetupRunEventsListener): () => void {
    const connection = this.eventStreamClient.open(
      `/api/setup/events?runId=${encodeURIComponent(runId)}`,
      {
        onMessage: (data) => {
          const event = parseEvent(data);
          if (event) listener.onEvent(event);
        },
        onClosed: () => listener.onStreamLost(),
      },
    );
    return () => connection.close();
  }
}
