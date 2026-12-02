import type {
  EngineChoice,
  MonitoringSnapshot,
} from '@/frontend/modules/monitoring/entities/monitoringSnapshot.js';
import { DEFAULT_ENGINE_CHOICE } from '@/frontend/modules/monitoring/entities/monitoringSnapshot.js';
import { MonitoringPresenter } from '@/frontend/modules/monitoring/interface-adapters/presenters/monitoring.presenter.js';
import type { MonitoringSectionViewModel } from '@/frontend/modules/monitoring/interface-adapters/viewModels/monitoring.viewModel.js';
import { monitoringTranslations } from '@/frontend/modules/monitoring/monitoring.translations.js';
import { RefreshMonitoringUseCase } from '@/frontend/modules/monitoring/usecases/refreshMonitoring.usecase.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { MonitoringSnapshotBuilder } from '@/tests/builders/frontend/monitoringSnapshot.builder.js';
import { StubMonitoringSnapshotGateway } from '@/tests/stubs/frontend/monitoringSnapshot.stub.js';

type Presentation = {
  readonly language?: Language;
  readonly engine?: EngineChoice;
  readonly concurrencyLimit?: number | null;
};

function presenter(language: Language = 'en'): MonitoringPresenter {
  return new MonitoringPresenter(new DictionaryTranslator(language, [monitoringTranslations]));
}

async function presentedSnapshot(snapshot: MonitoringSnapshot, presentation: Presentation = {}) {
  const gateway = new StubMonitoringSnapshotGateway();
  gateway.snapshot = snapshot;
  const reading = await new RefreshMonitoringUseCase(gateway).execute();
  const viewModel = presenter(presentation.language).present({
    reading,
    engine: presentation.engine ?? DEFAULT_ENGINE_CHOICE,
    concurrencyLimit: presentation.concurrencyLimit ?? null,
  });
  return snapshotOf(viewModel);
}

function snapshotOf(viewModel: MonitoringSectionViewModel) {
  if (viewModel.kind !== 'snapshot') throw new Error(`expected a snapshot, got ${viewModel.kind}`);
  return viewModel;
}

describe('monitoring presentation', () => {
  it('words the header', () => {
    expect(presenter('fr').presentHeader()).toEqual({
      title: 'Monitoring',
      subtitle:
        'Ressources en direct du serveur et de ses sessions de revue, actualisées toutes les 5 s.',
      refreshLabel: 'Rafraîchir',
    });
  });

  it('reads Measuring… before the first snapshot and the offline notice once a read failed', async () => {
    const gateway = new StubMonitoringSnapshotGateway();
    const refreshMonitoring = new RefreshMonitoringUseCase(gateway);
    const screen = { engine: DEFAULT_ENGINE_CHOICE, concurrencyLimit: null };
    const before = presenter().present({ ...screen, reading: refreshMonitoring.current() });
    gateway.snapshot = new Error('Monitoring request failed: 502');
    const offline = presenter().present({ ...screen, reading: await refreshMonitoring.execute() });

    expect(before).toEqual({ kind: 'status', message: 'Measuring…' });
    expect(offline).toEqual({
      kind: 'status',
      message: 'Server unreachable: the measures are no longer refreshed.',
    });
  });

  it('keeps the last snapshot under the offline notice when a later read fails', async () => {
    const gateway = new StubMonitoringSnapshotGateway();
    const refreshMonitoring = new RefreshMonitoringUseCase(gateway);
    await refreshMonitoring.execute();
    gateway.snapshot = new Error('down');

    const reading = await refreshMonitoring.execute();
    const viewModel = snapshotOf(
      presenter('fr').present({ reading, engine: DEFAULT_ENGINE_CHOICE, concurrencyLimit: null }),
    );

    expect(reading.snapshot).not.toBeNull();
    expect(viewModel.offlineMessage).toBe(
      'Serveur injoignable : les mesures ne sont plus actualisées.',
    );
  });

  it('formats the server card: status, uptime, version and supervisor', async () => {
    const healthy = await presentedSnapshot(new MonitoringSnapshotBuilder().build());
    const degraded = await presentedSnapshot(
      new MonitoringSnapshotBuilder().degraded('daemon unreachable').build(),
      { language: 'fr' },
    );

    expect(healthy.server).toEqual({
      title: 'Server',
      statusClassName: 'mon-status tone-ok mono',
      dotClassName: 'dot dot-ok',
      statusLabel: 'Operational',
      cells: [
        { label: 'Uptime', value: '1 d 2 h', title: null, className: 'mon-cell' },
        { label: 'Version', value: '4.1.0', title: null, className: 'mon-cell' },
        { label: 'Supervisor', value: 'Up', title: null, className: 'mon-cell is-wide' },
      ],
    });
    expect(degraded.server).toMatchObject({
      statusClassName: 'mon-status tone-error mono',
      statusLabel: 'Dégradé',
      cells: [
        { value: '1 j 2 h' },
        { value: '4.1.0' },
        { value: 'Arrêté · daemon unreachable', title: 'daemon unreachable' },
      ],
    });
  });

  it('formats the process card with its heap gauge and CPU', async () => {
    const viewModel = await presentedSnapshot(new MonitoringSnapshotBuilder().build());
    const firstSample = await presentedSnapshot(
      new MonitoringSnapshotBuilder().withFirstCpuSample().build(),
      { language: 'fr' },
    );

    expect(viewModel.process).toEqual({
      title: 'ReviewFlow process',
      pidLabel: 'PID 4242',
      heapGauge: {
        label: 'Heap used',
        detail: '70.0 MB / 100.0 MB',
        fillClassName: 'mon-fill is-warn',
        widthPercent: 70,
      },
      residentMemoryLabel: 'Resident memory',
      residentMemory: '200.0 MB',
      cpuLabel: 'CPU (% of one core)',
      cpu: '12.5 %',
    });
    expect(firstSample.process.cpu).toBe('mesure en cours');
  });

  it('formats the host card: RAM gauge against the free memory and the load average', async () => {
    const viewModel = await presentedSnapshot(new MonitoringSnapshotBuilder().build());

    expect(viewModel.host).toEqual({
      title: 'Host',
      ramGauge: {
        label: 'RAM',
        detail: '2.00 GB free / 8.00 GB',
        fillClassName: 'mon-fill is-warn',
        widthPercent: 75,
      },
      loadAverage: {
        label: 'Load average (1 · 5 · 15 min)',
        value: '0.50 · 0.75 · 1.00',
        title: null,
        className: 'mon-cell',
      },
    });
  });

  it('tones a gauge ok below 65 %, danger from 85 %, and empties it without a total', async () => {
    const snapshot = new MonitoringSnapshotBuilder().build();
    const relaxed = await presentedSnapshot({
      ...snapshot,
      host: { ...snapshot.host, freeMemoryBytes: snapshot.host.totalMemoryBytes },
    });
    const saturated = await presentedSnapshot({
      ...snapshot,
      host: { ...snapshot.host, freeMemoryBytes: 0 },
      process: { ...snapshot.process, memory: { ...snapshot.process.memory, heapTotalBytes: 0 } },
    });

    expect(relaxed.host.ramGauge).toMatchObject({
      fillClassName: 'mon-fill is-ok',
      widthPercent: 0,
    });
    expect(saturated.host.ramGauge).toMatchObject({
      fillClassName: 'mon-fill is-danger',
      widthPercent: 100,
    });
    expect(saturated.process.heapGauge.widthPercent).toBe(0);
  });

  it('titles the sessions with their count, the engine and the concurrency limit', async () => {
    const viewModel = await presentedSnapshot(
      new MonitoringSnapshotBuilder().withSession().build(),
      {
        language: 'fr',
        engine: { provider: 'anthropic', model: 'opus-4' },
        concurrencyLimit: 3,
      },
    );

    expect(viewModel.sessions).toEqual({
      ariaLabel: 'Sessions IA actives',
      title: 'Sessions IA actives (1 · Anthropic / opus-4)',
      isLive: true,
      concurrencyLabel: 'Limite de concurrence : 3',
      notice: null,
      table: {
        kind: 'rows',
        headers: ['Worktree', 'Depuis', 'Processus', 'Mémoire', 'CPU'],
        rows: [
          {
            worktree: 'github-acme-app-1526',
            duration: '5 min',
            processes: '3',
            memory: '300.0 MB',
            cpu: '40.0 %',
          },
        ],
      },
    });
  });

  it('marks a session without measures as unavailable and explains why', async () => {
    const viewModel = await presentedSnapshot(
      new MonitoringSnapshotBuilder().withUnmeasuredSession().withoutProcessMeasures().build(),
    );

    expect(viewModel.sessions.table).toMatchObject({
      rows: [{ processes: 'unavailable', memory: 'unavailable', cpu: 'unavailable' }],
    });
    expect(viewModel.sessions.notice).toBe(
      'Per-process measures are unavailable on this machine (Linux only).',
    );
  });

  it('says when no session runs, and when the session list could not be read', async () => {
    const viewModel = await presentedSnapshot(
      new MonitoringSnapshotBuilder().withUnavailableSessions().build(),
    );

    expect(viewModel.sessions).toMatchObject({
      title: 'Active AI sessions (0 · Anthropic / sonnet-4)',
      isLive: false,
      concurrencyLabel: null,
      notice: 'Review sessions unavailable: the AI session list could not be read.',
      table: { kind: 'empty', message: 'No active review session' },
    });
  });

  it('reads durations in hours, seconds, or a dash without a start', async () => {
    const snapshot = new MonitoringSnapshotBuilder().withSession().build();
    const session = snapshot.sessions.items[0];
    const durationOf = async (startedAt: string | null) => {
      const viewModel = await presentedSnapshot({
        ...snapshot,
        sessions: { ...snapshot.sessions, items: [{ ...session, startedAt }] },
      });
      return viewModel.sessions.table.kind === 'rows'
        ? viewModel.sessions.table.rows[0].duration
        : '';
    };

    expect(await durationOf('2026-12-02T08:55:00.000Z')).toBe('1 h 05 min');
    expect(await durationOf('2026-12-02T09:59:18.000Z')).toBe('42 s');
    expect(await durationOf(null)).toBe('—');
    expect(await durationOf('not a date')).toBe('—');
  });
});
