import { describe, expect, it } from 'vitest';

import { QueueSession } from '@/frontend/modules/reviewQueue/entities/queueSession.js';
import { buildReviewQueueModel } from '@/frontend/modules/reviewQueue/entities/reviewQueueModel.js';
import {
  approvalUrlOf,
  QueueRowPresenter,
} from '@/frontend/modules/reviewQueue/interface-adapters/presenters/queueRow.presenter.js';
import { ReviewQueuePresenter } from '@/frontend/modules/reviewQueue/interface-adapters/presenters/reviewQueue.presenter.js';
import { reviewQueueTranslations } from '@/frontend/modules/reviewQueue/reviewQueue.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import type { PullRequestRow } from '@/frontend/shared/pullRequest/pullRequestRow.js';
import type { ReviewSlaStatus } from '@/frontend/shared/reviewSla/reviewSla.js';
import { PullRequestRowBuilder } from '@/tests/builders/frontend/pullRequestRow.builder.js';

const HOUR = 3_600_000;

function rowPresenter(language: Language = 'en'): QueueRowPresenter {
  return new QueueRowPresenter(new DictionaryTranslator(language, [reviewQueueTranslations]));
}

function presentRow(
  row: PullRequestRow,
  flags: Partial<{ isExplaining: boolean; isNudgeArmed: boolean }> = {},
  language: Language = 'en',
) {
  return rowPresenter(language).present({
    row,
    isSelected: false,
    isChecked: false,
    isCursor: false,
    isNudgeArmed: flags.isNudgeArmed ?? false,
    isExplaining: flags.isExplaining ?? false,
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

describe('approval link of a queue row', () => {
  it('opens the files page of a GitHub pull request, without a double slash', () => {
    expect(approvalUrlOf('https://github.com/acme/api/pull/7', '#')).toBe(
      'https://github.com/acme/api/pull/7/files',
    );
    expect(approvalUrlOf('https://github.com/acme/api/pull/7/', '#')).toBe(
      'https://github.com/acme/api/pull/7/files',
    );
  });

  it('keeps a GitLab merge request as it is and neutralises an unsafe link', () => {
    expect(approvalUrlOf('https://gitlab.example.com/acme/api/-/merge_requests/7', '!')).toBe(
      'https://gitlab.example.com/acme/api/-/merge_requests/7',
    );
    expect(approvalUrlOf('javascript:alert(1)', '#')).toBe('#');
  });

  it('is the approve action of a GitHub row of the approve lane', () => {
    const view = presentRow(new PullRequestRowBuilder().onGithub().build());

    expect(view.action).toMatchObject({
      kind: 'approve',
      href: 'https://gitlab.example.com/acme/api/-/merge_requests/42/files',
    });
  });
});

describe('SLA cell of a queue row', () => {
  it('fills the bar with the elapsed share, clamped to 100 %', () => {
    const onTrack = presentRow(new PullRequestRowBuilder().withSla(sla('ok', 40)).build());
    const overdue = presentRow(new PullRequestRowBuilder().withSla(sla('breach', 125)).build());

    expect(onTrack.wait).toMatchObject({
      kind: 'sla',
      widthPercent: 40,
      isBreach: false,
      label: '1d 6h',
      title: 'Elapsed 1d 6h / target 24h (40%)',
    });
    expect(overdue.wait).toMatchObject({ widthPercent: 100, isBreach: true, label: '+6h' });
  });

  it('shows the wait of a row excluded from the SLA, in French', () => {
    const view = presentRow(
      new PullRequestRowBuilder().inLane('dormant').idleFor(40).build(),
      {},
      'fr',
    );

    expect(view.wait).toEqual({ kind: 'excluded', text: 'Hors SLA · 1 mois' });
  });
});

describe('Explain button of a queue row', () => {
  it('is busy while the PR detail panel loads the brief', () => {
    expect(presentRow(new PullRequestRowBuilder().build(), { isExplaining: true }).explain).toEqual(
      {
        label: 'Explain',
        ariaLabel: 'Explain pull request !42',
        isBusy: true,
      },
    );
    expect(presentRow(new PullRequestRowBuilder().build()).explain?.isBusy).toBe(false);
  });

  it('is absent from a pending review', () => {
    expect(presentRow(new PullRequestRowBuilder().inLane('pending').build()).explain).toBeNull();
  });

  it('follows the explaining ids of the queue screen', () => {
    const translator = new DictionaryTranslator('en', [reviewQueueTranslations]);
    const presenter = new ReviewQueuePresenter(translator, new QueueRowPresenter(translator));
    const rows = [
      new PullRequestRowBuilder().withNumber(1).build(),
      new PullRequestRowBuilder().withNumber(2).build(),
    ];
    const model = buildReviewQueueModel({
      rows,
      filters: new QueueSession('comfortable').filters(),
      dormantThresholdDays: 30,
      reviewSla: { targetHours: 24, warningPercent: 75 },
      nowMilliseconds: Date.parse('2026-12-02T10:00:00.000Z'),
    });

    const view = presenter.present({
      model,
      cursorId: null,
      selectedId: null,
      checkedIds: [],
      armedNudge: null,
      isLoading: false,
      explainingIds: ['gitlab-acme/api-2'],
    });

    expect(view.table.rows.map((row) => [row.id, row.explain?.isBusy])).toEqual([
      ['gitlab-acme/api-1', false],
      ['gitlab-acme/api-2', true],
    ]);
  });
});
