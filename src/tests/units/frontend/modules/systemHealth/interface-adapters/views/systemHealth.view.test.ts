import type { HealthPanelViewModel } from '@/frontend/modules/systemHealth/interface-adapters/viewModels/systemHealth.viewModel.js';
import {
  healthLinesView,
  healthPillView,
  manualUpdateView,
  platformInstructionsView,
  platformNoticeTitleView,
  versionUpdateButtonView,
} from '@/frontend/modules/systemHealth/interface-adapters/views/systemHealth.view.js';

const PANEL: HealthPanelViewModel = {
  tone: 'warn',
  pillLabel: 'Needs attention',
  title: 'System health',
  versionTag: 'v4.0.1',
  recheckLabel: 'Recheck',
  lines: [{ tone: 'ok', label: 'AI Engine', value: '<ok>', valueClassName: 'health-line-value' }],
};

describe('systemHealth views', () => {
  it('renders the legacy pill and lines, escaped', () => {
    expect(healthPillView(PANEL).toString()).toBe(
      '<span class="dot dot-warn" aria-hidden="true"></span>Needs attention',
    );
    expect(healthLinesView(PANEL).toString()).toBe(
      '<div class="health-line"><span class="dot dot-ok" aria-hidden="true"></span><span class="health-line-label">AI Engine</span><span class="health-line-value">&lt;ok&gt;</span></div>',
    );
  });

  it('renders the platform notice title, generic or per platform', () => {
    expect(platformNoticeTitleView('CLI not authenticated', true).toString()).toBe(
      '<i data-lucide="alert-triangle"></i> <span id="i18n-git-login-title">CLI not authenticated</span>',
    );
    expect(platformNoticeTitleView('GitLab CLI not authenticated', false).toString()).toBe(
      '<i data-lucide="alert-triangle"></i> GitLab CLI not authenticated',
    );
  });

  it('renders the platform instructions with an escaped webhook URL', () => {
    const markup = platformInstructionsView({
      installTitle: '1. Install and authenticate glab:',
      installCommand: 'sudo apt install glab',
      loginCommand: 'glab auth login',
      webhookTitle: '2. Configure the GitLab webhook:',
      webhookPath: 'Settings → Webhooks → Add webhook',
      webhookUrlLabel: 'URL',
      webhookUrl: 'http://<your-server>:3847/webhooks/gitlab',
      webhookDetails: ['Trigger: Merge request events'],
      reload: 'Then reload this page.',
    }).toString();

    expect(markup).toContain('<p style="margin: 0.5rem 0;"><code>glab auth login</code></p>');
    expect(markup).toContain(
      'URL: <code>http://&lt;your-server&gt;:3847/webhooks/gitlab</code></p>',
    );
    expect(markup).toContain(
      '<p style="margin: 0.25rem 0; font-size: 0.8rem;">Trigger: Merge request events</p>',
    );
  });

  it('renders the update buttons with their data-action and state', () => {
    expect(
      versionUpdateButtonView({
        id: 'version-check-btn',
        action: 'check-for-updates',
        label: 'Checking...',
        defaultLabel: 'Check updates',
        tooltip: 'Check for updates',
        disabled: true,
      }).toString(),
    ).toBe(
      '<button id="version-check-btn" class="btn btn-update" title="Check for updates" data-default-label="Check updates" data-action="check-for-updates" disabled>\n    <i data-lucide="download"></i> <span>Checking...</span>\n  </button>',
    );
    expect(
      versionUpdateButtonView({
        id: 'version-update-btn',
        action: 'trigger-version-update',
        label: 'Update to v4.1.0',
        defaultLabel: 'Update to v4.1.0',
        tooltip: null,
        disabled: false,
      }).toString(),
    ).toContain(
      '<button id="version-update-btn" class="btn btn-update" data-default-label="Update to v4.1.0" data-action="trigger-version-update">',
    );
  });

  it('renders the manual command escaped, with its copy action', () => {
    const markup = manualUpdateView({
      instruction: 'Permission denied. Run this command manually:',
      command: 'sudo npm i -g "reviewflow"',
      copyLabel: 'Copy command',
    }).toString();

    expect(markup).toContain('<code>sudo npm i -g &quot;reviewflow&quot;</code>');
    expect(markup).toContain(
      '<button class="btn btn-icon btn-copy" title="Copy command" data-action="copy-update-command">',
    );
  });
});
