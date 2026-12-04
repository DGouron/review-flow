import { DEFAULT_ENGINE_CHOICE } from '@/frontend/modules/monitoring/entities/monitoringSnapshot.js';
import { MonitoringPresenter } from '@/frontend/modules/monitoring/interface-adapters/presenters/monitoring.presenter.js';
import { monitoringView } from '@/frontend/modules/monitoring/interface-adapters/views/monitoring.view.js';
import { monitoringTranslations } from '@/frontend/modules/monitoring/monitoring.translations.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { MonitoringSnapshotBuilder } from '@/tests/builders/frontend/monitoringSnapshot.builder.js';

function rendered(snapshotBuilder: MonitoringSnapshotBuilder, offline = false): string {
  const presenter = new MonitoringPresenter(
    new DictionaryTranslator('en', [monitoringTranslations]),
  );
  return monitoringView(
    presenter.present({
      reading: { snapshot: snapshotBuilder.build(), offline },
      engine: DEFAULT_ENGINE_CHOICE,
      concurrencyLimit: 2,
    }),
  ).toString();
}

describe('monitoringView', () => {
  it('renders a status message alone', () => {
    expect(monitoringView({ kind: 'status', message: 'Measuring…' }).toString()).toBe(
      '<div class="queue-empty">Measuring…</div>',
    );
  });

  it('puts the server status and the process id in the card headers', () => {
    const markup = rendered(new MonitoringSnapshotBuilder());

    expect(markup.startsWith('<div class="mon-cards">')).toBe(true);
    expect(markup).toContain(
      '<section class="mon-card" aria-label="Server"><div class="mon-card-head"><span>Server</span><span class="mon-status tone-ok mono"><span class="dot dot-ok" aria-hidden="true"></span>Operational</span></div>',
    );
    expect(markup).toContain('<span class="mon-card-meta mono">PID 4242</span>');
  });

  it('draws the gauges with their tone and width', () => {
    expect(rendered(new MonitoringSnapshotBuilder())).toContain(
      '<div class="mon-track"><span class="mon-fill is-warn" style="width: 75%"></span></div>',
    );
  });

  it('titles the supervisor cell with its reason', () => {
    expect(rendered(new MonitoringSnapshotBuilder().degraded('daemon <unreachable>'))).toContain(
      '<div class="mon-cell is-wide" title="daemon &lt;unreachable&gt;"><div class="mon-label">Supervisor</div><div class="mon-cell-value mono">Down · daemon &lt;unreachable&gt;</div></div>',
    );
  });

  it('renders the session table with a live dot and the concurrency limit', () => {
    const markup = rendered(new MonitoringSnapshotBuilder().withSession());

    expect(markup).toContain(
      '<span class="mon-sessions-title"><span class="mon-live-dot" aria-hidden="true"></span>Active AI sessions (1 · Anthropic / sonnet-4)</span><span class="mon-card-meta mono">Concurrency limit: 2</span>',
    );
    expect(markup).toContain('<td>github-acme-app-1526</td>');
    expect(markup).toContain('<td class="mon-cpu">40.0 %</td>');
  });

  it('says when no session runs and shows the session notice', () => {
    const markup = rendered(new MonitoringSnapshotBuilder().withUnavailableSessions());

    expect(markup).toContain(
      '<p class="mon-notice"><span class="dot dot-warn" aria-hidden="true"></span> Review sessions',
    );
    expect(markup).toContain('<div class="queue-empty">No active review session</div>');
    expect(markup).not.toContain('<table');
  });

  it('puts the offline notice above the last snapshot', () => {
    expect(rendered(new MonitoringSnapshotBuilder(), true)).toMatch(
      /^<div class="queue-empty">Server unreachable[^<]*<\/div><div class="mon-cards">/,
    );
  });
});
