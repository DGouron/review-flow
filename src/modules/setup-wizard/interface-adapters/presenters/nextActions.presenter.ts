import type {
  NextActionsInput,
  NextActionsPort,
  NextActionsViewModel,
  WebhookRemainingSteps,
} from '@/modules/setup-wizard/entities/nextActions/nextActions.port.js';
import { truncateSecret } from '@/shared/services/secretGenerator.js';

export type {
  NextActionsInput,
  NextActionsViewModel,
} from '@/modules/setup-wizard/entities/nextActions/nextActions.port.js';

type PlatformSteps = Omit<WebhookRemainingSteps, 'exposeCommands'>;

const GITHUB_STEPS: PlatformSteps = {
  webhookSettings:
    'Dépôt GitHub → Settings → Webhooks → Add webhook (Content type: application/json)',
  event: 'Pull requests',
  followupEvents: ['Issue comments', 'Pull request reviews'],
  reviewTrigger: 'Ajoutez le label `needs-review` à la pull request',
};

const GITLAB_STEPS: PlatformSteps = {
  webhookSettings: 'Projet GitLab → Settings → Webhooks → Add new webhook',
  event: 'Merge request events',
  followupEvents: ['Comments'],
  reviewTrigger:
    'Assignez comme reviewer de la merge request le compte configuré (user.gitlabUsername)',
};

function remainingStepsFor(input: NextActionsInput): WebhookRemainingSteps {
  const platformSteps = input.platform === 'gitlab' ? GITLAB_STEPS : GITHUB_STEPS;
  return {
    exposeCommands: [
      `cloudflared tunnel --url http://localhost:${input.port}`,
      `ngrok http ${input.port}`,
    ],
    ...platformSteps,
  };
}

function remainingStepLines(steps: WebhookRemainingSteps, localBase: string): string[] {
  return [
    'Étapes restantes:',
    '  1. Exposez le serveur (une des deux commandes):',
    ...steps.exposeCommands.map((command) => `       ${command}`),
    `     puis remplacez ${localBase} par l'URL publique du tunnel`,
    `  2. Ajoutez le webhook: ${steps.webhookSettings}`,
    `  3. Événement à cocher: ${steps.event} (+ ${steps.followupEvents.join(', ')} pour les follow-ups)`,
    `  4. Déclenchez une review: ${steps.reviewTrigger}`,
  ];
}

export class NextActionsPresenter implements NextActionsPort {
  present(input: NextActionsInput): NextActionsViewModel {
    const localBase = `http://${input.host}:${input.port}`;
    const webhookUrl = `${localBase}/webhooks/${input.platform}`;
    const maskedSecret = truncateSecret(input.webhookSecret, 16);
    const fullSecret = input.showSecrets ? input.webhookSecret : null;
    const secretDisplay = input.showSecrets ? input.webhookSecret : maskedSecret;
    const remainingSteps = remainingStepsFor(input);
    const lines = [
      `Configurez le webhook sur ${input.platform}:`,
      `  URL=${webhookUrl}`,
      `  Secret=${secretDisplay}`,
      ...remainingStepLines(remainingSteps, localBase),
    ];
    return { webhookUrl, maskedSecret, fullSecret, remainingSteps, lines };
  }
}
