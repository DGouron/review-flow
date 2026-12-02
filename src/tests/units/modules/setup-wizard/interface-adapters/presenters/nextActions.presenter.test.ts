import { describe, it, expect } from 'vitest';

import { NextActionsPresenter } from '@/modules/setup-wizard/interface-adapters/presenters/nextActions.presenter.js';

describe('NextActionsPresenter', () => {
  const presenter = new NextActionsPresenter();

  it('builds the webhook URL from platform + host + port', () => {
    const vm = presenter.present({
      platform: 'github',
      host: 'reviewflow.example.com',
      port: 3847,
      webhookSecret: 'a'.repeat(64),
      projectPath: '/tmp/p',
      showSecrets: false,
    });
    expect(vm.webhookUrl).toBe('http://reviewflow.example.com:3847/webhooks/github');
  });

  it('masks the secret by default', () => {
    const secret = 'a'.repeat(64);
    const vm = presenter.present({
      platform: 'github',
      host: 'x',
      port: 3847,
      webhookSecret: secret,
      projectPath: '/tmp/p',
      showSecrets: false,
    });
    expect(vm.maskedSecret).not.toBe(secret);
    expect(vm.fullSecret).toBeNull();
  });

  it('exposes the full secret when --show-secrets is set', () => {
    const secret = 'a'.repeat(64);
    const vm = presenter.present({
      platform: 'github',
      host: 'x',
      port: 3847,
      webhookSecret: secret,
      projectPath: '/tmp/p',
      showSecrets: true,
    });
    expect(vm.fullSecret).toBe(secret);
  });

  it('lists the remaining GitHub steps after the URL and the secret', () => {
    const vm = presenter.present({
      platform: 'github',
      host: 'YOUR_HOST',
      port: 3847,
      webhookSecret: '',
      projectPath: '/tmp/p',
      showSecrets: false,
    });
    expect(vm.remainingSteps).toEqual({
      exposeCommands: ['cloudflared tunnel --url http://localhost:3847', 'ngrok http 3847'],
      webhookSettings:
        'Dépôt GitHub → Settings → Webhooks → Add webhook (Content type: application/json)',
      event: 'Pull requests',
      followupEvents: ['Issue comments', 'Pull request reviews'],
      reviewTrigger: 'Ajoutez le label `needs-review` à la pull request',
    });
    const secretLine = vm.lines.findIndex((line) => line.startsWith('  Secret='));
    expect(vm.lines.slice(secretLine + 1).join('\n')).toContain(
      'cloudflared tunnel --url http://localhost:3847',
    );
  });

  it('lists the remaining GitLab steps with the reviewer assignment as trigger', () => {
    const vm = presenter.present({
      platform: 'gitlab',
      host: 'YOUR_HOST',
      port: 3847,
      webhookSecret: '',
      projectPath: '/tmp/p',
      showSecrets: false,
    });
    expect(vm.remainingSteps).toEqual({
      exposeCommands: ['cloudflared tunnel --url http://localhost:3847', 'ngrok http 3847'],
      webhookSettings: 'Projet GitLab → Settings → Webhooks → Add new webhook',
      event: 'Merge request events',
      followupEvents: ['Comments'],
      reviewTrigger:
        'Assignez comme reviewer de la merge request le compte configuré (user.gitlabUsername)',
    });
  });
});
