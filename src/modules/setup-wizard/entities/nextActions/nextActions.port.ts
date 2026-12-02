import type { Platform } from '@/modules/setup-wizard/entities/projectContext/projectContext.schema.js';

export interface NextActionsInput {
  platform: Platform;
  host: string;
  port: number;
  webhookSecret: string;
  projectPath: string;
  showSecrets: boolean;
}

export interface WebhookRemainingSteps {
  exposeCommands: string[];
  webhookSettings: string;
  event: string;
  followupEvents: string[];
  reviewTrigger: string;
}

export interface NextActionsViewModel {
  webhookUrl: string;
  maskedSecret: string;
  fullSecret: string | null;
  remainingSteps: WebhookRemainingSteps;
  lines: string[];
}

export interface NextActionsPort {
  present(input: NextActionsInput): NextActionsViewModel;
}
