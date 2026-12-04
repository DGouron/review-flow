import { capacityTranslations } from '@/frontend/modules/capacity/capacity.translations.js';
import type { ActiveJob } from '@/frontend/modules/capacity/entities/headerCapacity.js';
import { headerCapacity } from '@/frontend/modules/capacity/entities/headerCapacity.js';
import { CapacityPresenter } from '@/frontend/modules/capacity/interface-adapters/presenters/capacity.presenter.js';
import {
  capacityBadgeView,
  capacityPopoverView,
} from '@/frontend/modules/capacity/interface-adapters/views/capacity.view.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';

function presenter(language: Language = 'en') {
  return new CapacityPresenter(new DictionaryTranslator(language, [capacityTranslations]));
}

const RUNNING: ActiveJob = {
  id: 'gitlab-acme/api-42',
  mrNumber: '42',
  title: 'feat: <rate> limiting',
  project: 'acme/api',
  isQueued: false,
};
const QUEUED: ActiveJob = { ...RUNNING, id: 'github-acme/web-7', mrNumber: '7', isQueued: true };

describe('CapacityPresenter', () => {
  it('counts the queued reviews and flags a saturated capacity', () => {
    const capacity = headerCapacity({ running: 2, total: 2 }, [RUNNING, QUEUED]);

    expect(capacity).toEqual({
      runningCount: 2,
      totalCapacity: 2,
      queuedCount: 1,
      isSaturated: true,
    });
    expect(presenter().present(capacity)).toEqual({
      className: 'pill header-capacity-badge header-capacity-badge--saturated',
      title: 'Capacity reached: the next reviews wait in the queue',
      runningCount: 2,
      totalCapacity: 2,
      queuedCount: 1,
    });
  });

  it('lists the running reviews with their platform prefix and the summary', () => {
    const viewModel = presenter().presentPopover({
      capacity: headerCapacity({ running: 1, total: 2 }, [RUNNING, QUEUED]),
      jobs: [RUNNING, QUEUED, { ...RUNNING, id: 'github-acme/web-9', mrNumber: '9' }],
    });

    expect(viewModel.items.map((item) => item.reference)).toEqual(['!42', '#9']);
    expect(viewModel.idleLabel).toBeNull();
    expect(viewModel.summary).toBe('1/2 running · 1 queued');
  });

  it('says when no review runs, in french', () => {
    const viewModel = presenter('fr').presentPopover({
      capacity: headerCapacity({ running: 0, total: 2 }, []),
      jobs: [],
    });

    expect(viewModel.title).toBe('Workers IA');
    expect(viewModel.idleLabel).toBe('Aucune review IA en cours actuellement.');
    expect(presenter('fr').present(headerCapacity({ running: 0, total: 2 }, [])).title).toContain(
      'capacité en parallèle',
    );
  });
});

describe('capacity views', () => {
  it('renders the legacy badge', () => {
    expect(
      capacityBadgeView(
        presenter().present(headerCapacity({ running: 1, total: 2 }, [QUEUED])),
      ).toString(),
    ).toBe(
      '<button type="button" id="header-capacity-badge" class="pill header-capacity-badge" data-action="toggle-capacity" aria-expanded="false" aria-controls="capacity-popover" title="Reviews running across all projects / parallel capacity"><span class="live-radar" aria-hidden="true"></span><span class="mono"><strong>1</strong>/2 · <span class="header-capacity-queued">1</span></span></button>',
    );
  });

  it('renders the popover items escaped, or the idle line', () => {
    const capacity = headerCapacity({ running: 1, total: 2 }, []);
    const busy = capacityPopoverView(
      presenter().presentPopover({ capacity, jobs: [RUNNING] }),
    ).toString();
    const idle = capacityPopoverView(presenter().presentPopover({ capacity, jobs: [] })).toString();

    expect(busy).toBe(
      '<div class="popover-title">AI Workers</div><div class="capacity-popover-list"><div class="capacity-popover-item"><div class="capacity-popover-meta"><span class="mono">!42</span><span class="capacity-popover-project">acme/api</span></div><div class="capacity-popover-title">feat: &lt;rate&gt; limiting</div></div></div><div class="capacity-popover-footer mono">1/2 running · 0 queued</div>',
    );
    expect(idle).toContain(
      '<div class="capacity-popover-empty">No AI review running right now.</div>',
    );
  });
});
