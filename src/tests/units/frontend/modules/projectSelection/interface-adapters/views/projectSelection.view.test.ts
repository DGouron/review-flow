import {
  configInfoView,
  configStatusView,
  projectTabsView,
} from '@/frontend/modules/projectSelection/interface-adapters/views/projectSelection.view.js';

describe('projectSelection views', () => {
  it('renders the legacy tab bar with escaped labels and SLA counts', () => {
    const markup = projectTabsView([
      {
        id: 'overview',
        label: 'All projects',
        className: 'dashboard-tab',
        enabled: 'true',
        ariaSelected: 'false',
        sla: null,
      },
      {
        id: '/repos/<api>',
        label: '<api>',
        className: 'dashboard-tab is-active',
        enabled: 'true',
        ariaSelected: 'true',
        sla: {
          activeCount: 3,
          breachCount: 1,
          breachClassName: 'dashboard-tab-breach mono is-breach',
        },
      },
    ]).toString();

    expect(markup).toBe(
      '<nav class="dashboard-tab-bar" role="tablist">' +
        '<button type="button" class="dashboard-tab" data-action="select-project-tab" data-tab-id="overview" data-enabled="true" role="tab" aria-selected="false">All projects</button>' +
        '<button type="button" class="dashboard-tab is-active" data-action="select-project-tab" data-tab-id="/repos/&lt;api&gt;" data-enabled="true" role="tab" aria-selected="true">&lt;api&gt;<span class="dashboard-tab-counts"><span class="dashboard-tab-count mono">3</span><span class="dashboard-tab-breach mono is-breach" data-sla-breach-count="1">1</span></span></button>' +
        '</nav>',
    );
  });

  it('renders the config status with the error icon and an escaped text', () => {
    expect(
      configStatusView({
        className: 'config-status error',
        text: '<bad>',
        withErrorIcon: true,
      }).toString(),
    ).toBe('<i data-lucide="x-circle"></i> &lt;bad&gt;');
    expect(
      configStatusView({
        className: 'config-status success',
        text: '/repos/api',
        withErrorIcon: false,
      }).toString(),
    ).toBe('/repos/api');
  });

  it('renders the config info like the legacy footer', () => {
    expect(
      configInfoView({
        platformLabel: 'GitLab',
        engineCaption: 'AI engine',
        engineLabel: 'Anthropic / opus-4',
        skills: 'review / followup',
      }).toString(),
    ).toBe(
      '<span>GitLab</span><span>AI engine: <strong>Anthropic / opus-4</strong></span><span class="config-info-skills">skills: review / followup</span>',
    );
  });
});
