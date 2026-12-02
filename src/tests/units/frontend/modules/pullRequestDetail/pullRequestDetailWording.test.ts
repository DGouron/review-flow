import { describe, expect, it } from 'vitest';

import { buildPullRequestDetail } from '@/frontend/modules/pullRequestDetail/entities/pullRequestDetail.js';
import { parseTrackedMergeRequest } from '@/frontend/modules/pullRequestDetail/entities/trackedMergeRequest.schema.js';
import { PullRequestBriefPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/pullRequestBrief.presenter.js';
import { PullRequestDetailPresenter } from '@/frontend/modules/pullRequestDetail/interface-adapters/presenters/pullRequestDetail.presenter.js';
import { pullRequestDetailView } from '@/frontend/modules/pullRequestDetail/interface-adapters/views/pullRequestDetail.view.js';
import { pullRequestDetailTranslations } from '@/frontend/modules/pullRequestDetail/pullRequestDetail.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import type { PullRequestRow } from '@/frontend/shared/pullRequest/pullRequestRow.js';
import type { ReviewSlaStatus } from '@/frontend/shared/reviewSla/reviewSla.js';
import { MergeRequestRecordPayloadBuilder } from '@/tests/builders/frontend/mergeRequestRecordPayload.builder.js';
import { PullRequestRowBuilder } from '@/tests/builders/frontend/pullRequestRow.builder.js';

const HOUR = 3_600_000;

function present(row: PullRequestRow, tracked: unknown, language: Language = 'en') {
  const translator = new DictionaryTranslator(language, [pullRequestDetailTranslations]);
  const presenter = new PullRequestDetailPresenter(
    translator,
    new PullRequestBriefPresenter(translator),
  );
  return presenter.present({
    detail: buildPullRequestDetail(row, parseTrackedMergeRequest(tracked)),
    brief: { status: 'idle' },
    engine: { provider: 'anthropic', model: 'sonnet-4' },
  });
}

function sla(state: ReviewSlaStatus['state'], percent: number): ReviewSlaStatus {
  return {
    state,
    elapsedMilliseconds: 30 * HOUR,
    elapsedHours: 30,
    overrunMilliseconds: state === 'breach' ? 6 * HOUR : 0,
    overrunHours: state === 'breach' ? 6 : 0,
    ratio: percent / 100,
    percent,
    targetHours: 24,
    warningPercent: 75,
  };
}

function actionsOf(view: ReturnType<typeof present>): string[] {
  return view.actions.map((action) => (action.kind === 'link' ? 'link' : action.action));
}

describe('PR detail wording', () => {
  it('summarises verdict, counts, author, branches and who asked for the review', () => {
    const view = present(
      new PullRequestRowBuilder().build(),
      new MergeRequestRecordPayloadBuilder().build(),
    );

    expect(view.reference).toBe('!42');
    expect(view.author).toEqual({ kind: 'known', initials: 'AM', label: 'Alice Martin' });
    expect(view.lastActivity).toBe('Last activity 2 days ago');
    expect(view.branches).toBe('feat/login → main');
    expect(view.requestedBy).toBe('Review requested by Bob Stone');
    expect(view.gradeText).toBe('A');
    expect(view.verdictTitle).toBe('Ready');
    expect(view.passes).toBe('2 review(s) · 1 follow-up(s)');
    expect(view.stats.map((stat) => stat.value)).toEqual([1, 0, 1, 3]);
    expect(view.nextText).toBe('You: approve on the platform.');
  });

  it('words an untracked running review in French, without author, verdict nor activity', () => {
    const row = new PullRequestRowBuilder()
      .inLane('review')
      .withoutAuthor()
      .withoutVerdict()
      .withJob('job-7')
      .build();

    const view = present(row, null, 'fr');

    expect(view.author).toEqual({ kind: 'unknown', label: 'Auteur inconnu' });
    expect(view.lastActivity).toBeNull();
    expect(view.branches).toBeNull();
    expect(view.gradeText).toBe('—');
    expect(view.gradeClass).toBe('grade grade-lg grade-none');
    expect(view.verdictTitle).toBe('Pas encore de verdict');
    expect(view.autoFollowup).toBeNull();
    expect(actionsOf(view)).toEqual(['open-tribunal', 'link']);
  });

  it('asks you to settle warnings before approving, and offers the follow-up', () => {
    const view = present(
      new PullRequestRowBuilder().build(),
      new MergeRequestRecordPayloadBuilder().withWarnings(2).build(),
    );

    expect(view.nextText).toBe('You: decide on the remaining warnings, then approve.');
    expect(actionsOf(view)).toEqual([
      'followup',
      'park',
      'mark-merged',
      'open-history',
      'open-tribunal',
      'link',
    ]);
  });

  it('tells the author to run the follow-up when it is not automatic', () => {
    const view = present(
      new PullRequestRowBuilder().inLane('fix').build(),
      new MergeRequestRecordPayloadBuilder().withoutAutoFollowup().build(),
    );

    expect(view.nextText).toBe('Author: push a fix, then run the follow-up.');
    expect(view.autoFollowup?.isChecked).toBe(false);
  });

  it('offers unpark for a parked row and words dormant and long idle rows', () => {
    const tracked = new MergeRequestRecordPayloadBuilder().build();
    const parked = present(new PullRequestRowBuilder().inLane('parked').build(), tracked);
    const dormant = present(
      new PullRequestRowBuilder().inLane('dormant').idleFor(65).build(),
      tracked,
    );

    expect(actionsOf(parked)[0]).toBe('unpark');
    expect(parked.nextText).toBe('Parked locally. Unpark it to return it to the active queue.');
    expect(dormant.lastActivity).toBe('Last activity idle for 2 month(s)');
    expect(dormant.nextText).toContain('nudge the author');
  });

  it('shows the SLA progress for each state', () => {
    const ok = present(new PullRequestRowBuilder().withSla(sla('ok', 40)).build(), null);
    const warn = present(new PullRequestRowBuilder().withSla(sla('warn', 80)).build(), null);
    const breach = present(new PullRequestRowBuilder().withSla(sla('breach', 125)).build(), null);

    expect(ok.sla?.badge).toBe('40% · On track');
    expect(warn.sla?.iconName).toBe('alert-triangle');
    expect(warn.sla?.summary).toBe('1d 6h / 24h (80%)');
    expect(breach.sla?.badge).toBe('+6h over SLA');
    expect(breach.sla?.summary).toBe('1d 6h / 24h · +6h over SLA');
    expect(breach.sla?.fillPercent).toBe(100);
  });

  it('renders the detail with its tracked actions and the brief slot', () => {
    const markup = pullRequestDetailView(
      present(
        new PullRequestRowBuilder().withSla(sla('ok', 40)).build(),
        new MergeRequestRecordPayloadBuilder().build(),
      ),
    ).toString();

    expect(markup).toContain('<span class="chip chip-mono">api</span>');
    expect(markup).toContain(
      'data-action="mark-merged" data-mr-id="gitlab-acme/api-42" data-mr-number="42"',
    );
    expect(markup).toContain('data-action="open-tribunal" data-job-id="" data-mr-number="42"');
    expect(markup).toContain(
      '<input type="checkbox" data-action="toggle-auto-followup" data-mr-id="gitlab-acme/api-42" checked>',
    );
    expect(markup).toContain('style="width:40%"');
    expect(markup).toContain(
      '<div id="pr-brief-slot" class="pr-brief-slot"><div class="brief-ask">',
    );
  });
});
