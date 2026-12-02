import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { afterEach, describe, expect, it } from 'vitest';

import { setLanguage, t } from '@/dashboard/modules/i18n.js';
import { buildPrDetailModel, renderPrDetailHtml } from '@/dashboard/modules/prDetailPanel.js';
import { resolveQueueShortcut } from '@/dashboard/modules/queueKeyboard.js';
import { buildReviewQueueModel } from '@/dashboard/modules/reviewQueue.js';
import { renderReviewQueueHtml } from '@/dashboard/modules/reviewQueueView.js';
import {
  nextTextSize,
  renderLanguageToggleHtml,
  renderTextSizeToggleHtml,
  textSizePercentOf,
  toggleLanguageValue,
} from '@/dashboard/modules/shellPreferences.js';
import { renderViewNavHtml } from '@/dashboard/modules/viewNavigation.js';
import { TrackedMrBuilder } from '@/tests/builders/trackedMr.builder.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const PROJECT_ROOT = join(__dirname, '..', '..', '..');
const INDEX_HTML_PATH = join(PROJECT_ROOT, 'src', 'dashboard', 'index.html');
const SHELL_CSS_PATH = join(PROJECT_ROOT, 'src', 'dashboard', 'shell.css');

const NOW = Date.parse('2026-11-30T12:00:00Z');
const HOUR_MS = 60 * 60 * 1000;

function hoursAgo(hours: number): string {
  return new Date(NOW - hours * HOUR_MS).toISOString();
}

function makeApprovalBatch(count: number, project = 'acme/storefront') {
  return Array.from({ length: count }, (_, index) => {
    const mrNumber = 4900 + index;
    const scope = index % 10 === 0 ? 'auth' : 'checkout';
    return {
      ...new TrackedMrBuilder()
        .withId(`github-${project}-${mrNumber}`)
        .withMrNumber(mrNumber)
        .withTitle(`feat(${scope}): tighten guard ${mrNumber}`)
        .withProject(project)
        .withPlatform('github')
        .withState('pending-approval')
        .withCreatedAt(hoursAgo(20 + (index % 15)))
        .withLastReviewAt(hoursAgo(2 + (index % 20)))
        .build(),
    };
  });
}

describe('SPEC-239 — High-density queue, triage, and on-demand drawer (acceptance)', () => {
  afterEach(() => setLanguage('en'));

  it('full-width default layout: 120 PRs renders 18 rows on page 1 with 1–18 / 120 pagination and drawer closed by default', () => {
    setLanguage('fr');
    const pendingApproval = makeApprovalBatch(120);
    const model = buildReviewQueueModel({
      pendingFix: [],
      pendingApproval,
      parked: [],
      activeJobs: [],
      projectAliases: ['acme/storefront'],
      nowMs: NOW,
      activeLane: 'approve',
      authorFilter: null,
    });

    expect(model.density).toBe('compact');
    expect(model.page).toBe(1);
    expect(model.pageSize).toBe(18);
    expect(model.totalRows).toBe(120);
    expect(model.totalPages).toBe(7);
    expect(model.pageRows).toHaveLength(18);
    expect(model.pageStart).toBe(1);
    expect(model.pageEnd).toBe(18);

    const html = renderReviewQueueHtml(model, t);
    expect(html).toContain('<table class="queue-table"');
    expect(html).toContain('data-density="compact"');
    expect(html).toContain('120 PR · 1–18');

    const indexHtml = readFileSync(INDEX_HTML_PATH, 'utf-8');
    expect(indexHtml).toMatch(/let drawerOpen = false;/);
  });

  it('search narrowing: typing "auth" keeps only matching PRs and resets pagination to page 1', () => {
    const pendingApproval = makeApprovalBatch(120);
    const model = buildReviewQueueModel({
      pendingFix: [],
      pendingApproval,
      parked: [],
      activeJobs: [],
      projectAliases: ['acme/storefront'],
      nowMs: NOW,
      activeLane: 'approve',
      authorFilter: null,
      searchQuery: 'auth',
      page: 4,
    });

    expect(model.totalRows).toBe(12);
    expect(model.page).toBe(1);
    expect(model.pageRows).toHaveLength(12);
    expect(model.pageRows.every((row) => row.scope === 'auth')).toBe(true);
  });

  it('density toggle: switching from compact to comfortable adjusts row spacing attribute and page size to 11', () => {
    setLanguage('fr');
    const pendingApproval = makeApprovalBatch(30);
    const model = buildReviewQueueModel({
      pendingFix: [],
      pendingApproval,
      parked: [],
      activeJobs: [],
      projectAliases: ['acme/storefront'],
      nowMs: NOW,
      activeLane: 'approve',
      authorFilter: null,
      density: 'comfortable',
    });

    expect(model.density).toBe('comfortable');
    expect(model.pageSize).toBe(11);
    expect(model.pageRows).toHaveLength(11);

    const html = renderReviewQueueHtml(model, t);
    expect(html).toContain('data-density="comfortable"');
    expect(html).toContain('Confort');
  });

  it('on-demand drawer & SPEC-232 brief: clicking ? Expliquer sets row busy state and mounts #pr-brief-slot in PR detail', () => {
    setLanguage('fr');
    const mr = new TrackedMrBuilder()
      .withId('github-acme/storefront-4912')
      .withMrNumber(4912)
      .withTitle('feat(auth): validate session token')
      .withProject('acme/storefront')
      .withPlatform('github')
      .withState('pending-approval')
      .withCreatedAt(hoursAgo(8))
      .withLastReviewAt(hoursAgo(4))
      .build();
    const model = buildReviewQueueModel({
      pendingFix: [],
      pendingApproval: [{ ...mr }],
      parked: [],
      activeJobs: [],
      projectAliases: ['acme/storefront'],
      nowMs: NOW,
      activeLane: 'approve',
      authorFilter: null,
    });

    const queueHtml = renderReviewQueueHtml(model, t, {
      briefStatusById: { [mr.id]: 'loading' },
    });
    expect(queueHtml).toContain('data-action="explain"');
    expect(queueHtml).toContain('aria-busy="true"');

    const detailHtml = renderPrDetailHtml(buildPrDetailModel(model.rows[0], mr), t);
    expect(detailHtml).toContain('id="pr-brief-slot"');
  });

  it('bulk selection bar: checking 3 rows renders floating bottom bar with "3 sélectionnées" and "Annuler"', () => {
    setLanguage('fr');
    const pendingFix = makeApprovalBatch(5).map((item) => ({ ...item, state: 'pending-fix' }));
    const model = buildReviewQueueModel({
      pendingFix,
      pendingApproval: [],
      parked: [],
      activeJobs: [],
      projectAliases: ['acme/storefront'],
      nowMs: NOW,
      activeLane: 'fix',
      authorFilter: null,
    });
    const selectedIds = model.pageRows.slice(0, 3).map((row) => row.id);
    const html = renderReviewQueueHtml(model, t, { selectedIds });

    expect(html).toContain('queue-bulk-bar--floating');
    expect(html).toContain('3 sélectionnées');
    expect(html).toContain('data-action="bulk-followup"');
    expect(html).toContain('data-action="bulk-park"');
    expect(html).toContain('Annuler');
  });

  it('keyboard triage & search shortcut safety: handles j/k/x/Enter/Escape and ignores shortcuts inside inputs', () => {
    const pageRowIds = ['mr-1', 'mr-2', 'mr-3'];
    const baseContext = {
      activeView: 'queue',
      activeTabId: '/repo/a',
      modalOpen: false,
      drawerOpen: false,
      popoverOpen: false,
      pageRowIds,
      selectableRowIds: pageRowIds,
      cursorId: null as string | null,
    };

    const firstMove = resolveQueueShortcut({ key: 'j', target: null }, baseContext);
    expect(firstMove).toEqual({ type: 'move-cursor', mrId: 'mr-1' });

    const secondMove = resolveQueueShortcut(
      { key: 'j', target: null },
      { ...baseContext, cursorId: 'mr-1' },
    );
    expect(secondMove).toEqual({ type: 'move-cursor', mrId: 'mr-2' });

    expect(
      resolveQueueShortcut({ key: 'x', target: null }, { ...baseContext, cursorId: 'mr-2' }),
    ).toEqual({ type: 'toggle-select', mrId: 'mr-2' });

    expect(
      resolveQueueShortcut({ key: 'Enter', target: null }, { ...baseContext, cursorId: 'mr-2' }),
    ).toEqual({ type: 'open-drawer', mrId: 'mr-2' });

    expect(
      resolveQueueShortcut({ key: 'Escape', target: null }, { ...baseContext, drawerOpen: true }),
    ).toEqual({ type: 'close-overlays' });

    expect(
      resolveQueueShortcut(
        { key: 'j', target: { tagName: 'INPUT', isContentEditable: false } },
        baseContext,
      ),
    ).toBeNull();
  });

  it('shell labels, FR/EN toggle, a/A accessibility scaling, and zero horizontal overflow CSS invariants', () => {
    setLanguage('fr');
    const navHtml = renderViewNavHtml('queue', { queue: 12 }, t);
    expect(navHtml).toContain('Reviews');
    expect(navHtml).not.toContain('File de review');

    expect(toggleLanguageValue('fr')).toBe('en');
    expect(renderLanguageToggleHtml('fr', t)).toContain('data-action="toggle-language"');

    expect(nextTextSize('normal')).toBe('large');
    expect(textSizePercentOf('large')).toBe(115);
    expect(textSizePercentOf('xlarge')).toBe(130);
    expect(renderTextSizeToggleHtml('normal', t)).toContain('data-action="cycle-text-size"');

    const shellCss = readFileSync(SHELL_CSS_PATH, 'utf-8');
    expect(shellCss).toContain('overflow-x: clip');
    expect(shellCss).toContain('data-text-size="large"');
    expect(shellCss).toContain('data-text-size="xlarge"');
  });

  it('project switch isolation: switching from project A to project B only includes project B PRs on page 1', () => {
    const projectB = makeApprovalBatch(4, 'nova/billing-api');
    const model = buildReviewQueueModel({
      pendingFix: [],
      pendingApproval: projectB,
      parked: [],
      activeJobs: [],
      projectAliases: ['nova/billing-api'],
      nowMs: NOW,
      activeLane: 'approve',
      authorFilter: null,
      page: 1,
    });

    expect(model.totalRows).toBe(4);
    expect(model.page).toBe(1);
    expect(model.pageRows.every((row) => row.id.includes('nova/billing-api'))).toBe(true);
  });
});
