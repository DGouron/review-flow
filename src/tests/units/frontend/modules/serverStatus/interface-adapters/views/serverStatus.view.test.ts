import { serverStatusView } from '@/frontend/modules/serverStatus/interface-adapters/views/serverStatus.view.js';

describe('serverStatusView', () => {
  it('renders the headline, each detail and the refresh action', () => {
    const markup = serverStatusView({
      tone: 'warning',
      headline: 'v4.0.1',
      details: ['Update available: v4.1.0'],
      refreshLabel: 'Refresh',
    }).toString();

    expect(markup).toContain('data-tone="warning"');
    expect(markup).toContain('<strong class="server-status-headline">v4.0.1</strong>');
    expect(markup).toContain('<span class="server-status-detail">Update available: v4.1.0</span>');
    expect(markup).toContain('data-action="refresh-server-status"');
    expect(markup).toContain('>Refresh</button>');
  });

  it('escapes every text it renders', () => {
    const markup = serverStatusView({
      tone: 'ok',
      headline: '<img src=x>',
      details: ['<script>'],
      refreshLabel: '"quoted"',
    }).toString();

    expect(markup).toContain('&lt;img src=x&gt;');
    expect(markup).toContain('&lt;script&gt;');
    expect(markup).toContain('&quot;quoted&quot;');
    expect(markup).not.toContain('<script>');
  });
});
