import { z } from 'zod';

import type { ReviewTimeoutAnswer } from '@/frontend/modules/settings/entities/globalReviewSettings.js';
import type { GlobalReviewSettingsGateway } from '@/frontend/modules/settings/entities/settings.gateway.js';
import type { HttpClient } from '@/frontend/shared/foundation/httpClient.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';

const settingAnswerSchema = z.record(z.string(), z.unknown());

function textOf(body: unknown, field: string): string | null {
  const value = settingAnswerSchema.parse(body)[field];
  return typeof value === 'string' && value !== '' ? value : null;
}

function numberOf(body: Readonly<Record<string, unknown>>, field: string): number | null {
  const value = body[field];
  return typeof value === 'number' ? value : null;
}

function succeeded(body: unknown): boolean {
  return settingAnswerSchema.parse(body).success === true;
}

/** `/api/settings/model`, `/triggerMode`, `/reviewTimeout`, `/language` (`settings.routes.ts`). */
export class GlobalReviewSettingsHttpGateway implements GlobalReviewSettingsGateway {
  constructor(private readonly httpClient: HttpClient) {}

  async fetchModel(): Promise<string | null> {
    return textOf((await this.httpClient.get('/api/settings/model')).body, 'model');
  }

  async saveModel(model: string): Promise<boolean> {
    return succeeded((await this.httpClient.send('POST', '/api/settings/model', { model })).body);
  }

  async fetchTriggerMode(): Promise<string | null> {
    return textOf((await this.httpClient.get('/api/settings/triggerMode')).body, 'triggerMode');
  }

  async saveTriggerMode(triggerMode: string): Promise<boolean> {
    const response = await this.httpClient.send('POST', '/api/settings/triggerMode', {
      triggerMode,
    });
    return succeeded(response.body);
  }

  async fetchReviewTimeout(): Promise<ReviewTimeoutAnswer | null> {
    const response = await this.httpClient.get('/api/settings/reviewTimeout');
    const answer = settingAnswerSchema.parse(response.body);
    const minutes = numberOf(answer, 'reviewTimeoutMinutes');
    if (!minutes) return null;
    return { minutes, min: numberOf(answer, 'minMinutes'), max: numberOf(answer, 'maxMinutes') };
  }

  async saveReviewTimeout(minutes: number): Promise<number | null> {
    const response = await this.httpClient.send('POST', '/api/settings/reviewTimeout', {
      reviewTimeoutMinutes: minutes,
    });
    const answer = settingAnswerSchema.parse(response.body);
    return answer.success === true ? numberOf(answer, 'reviewTimeoutMinutes') : null;
  }

  async saveInterfaceLanguage(language: Language): Promise<void> {
    await this.httpClient.send('POST', '/api/settings/language', { language });
  }
}
