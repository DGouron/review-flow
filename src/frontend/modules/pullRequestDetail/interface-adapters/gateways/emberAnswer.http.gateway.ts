import { z } from 'zod';

import type { EmberEvent } from '@/frontend/modules/pullRequestDetail/entities/emberConversation.js';
import type { EmberGateway } from '@/frontend/modules/pullRequestDetail/entities/pullRequestDetail.gateway.js';
import type { TextStreamClient } from '@/frontend/shared/stream/textStream.js';

const DATA_PREFIX = 'data: ';

const eventSchema = z.looseObject({ type: z.string() });

function emberEventOf(data: string): EmberEvent | null {
  let payload: unknown;
  try {
    payload = JSON.parse(data);
  } catch {
    return null;
  }
  const parsed = eventSchema.safeParse(payload);
  if (!parsed.success) return null;
  const event = parsed.data;
  if (event.type === 'chunk') {
    return { kind: 'chunk', text: typeof event.text === 'string' ? event.text : '' };
  }
  if (event.type === 'status') {
    return { kind: 'status', state: typeof event.state === 'string' ? event.state : '' };
  }
  if (event.type === 'error') {
    return { kind: 'error', message: typeof event.message === 'string' ? event.message : null };
  }
  return { kind: 'other' };
}

/** `POST /api/ember/ask`: the answer streams back as `data: {json}` lines (legacy `connectEmberStream`). */
export class EmberAnswerHttpGateway implements EmberGateway {
  constructor(private readonly streamClient: TextStreamClient) {}

  async ask(question: string, onEvent: (event: EmberEvent) => void): Promise<boolean> {
    const response = await this.streamClient.post('/api/ember/ask', { question });
    const chunks = response.chunks;
    if (chunks === null) return false;
    const consumeLine = (line: string): void => {
      if (!line.startsWith(DATA_PREFIX)) return;
      const event = emberEventOf(line.slice(DATA_PREFIX.length));
      if (event !== null) onEvent(event);
    };
    let buffer = '';
    for (let chunk = await chunks.read(); chunk !== null; chunk = await chunks.read()) {
      buffer += chunk;
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      lines.forEach(consumeLine);
    }
    if (buffer.length > 0) consumeLine(buffer);
    return true;
  }
}
