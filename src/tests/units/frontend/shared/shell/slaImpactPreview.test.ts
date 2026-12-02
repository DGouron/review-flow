import { SlaImpactPreview } from '@/frontend/shared/shell/slaImpactPreview.js';

const DRAFT = { targetHours: 48, warningPercent: 75, dormantThresholdDays: 30 };

describe('SlaImpactPreview', () => {
  it('has no breach count while the review queue provides none', () => {
    expect(new SlaImpactPreview().breachCount(DRAFT)).toBeNull();
  });

  it('asks the provided counter for the draft policy', () => {
    const preview = new SlaImpactPreview();
    preview.provide((draft) => draft.targetHours / 12);

    expect(preview.breachCount(DRAFT)).toBe(4);
  });

  it('forgets the counter its provider withdrew, but not a newer one', () => {
    const preview = new SlaImpactPreview();
    const withdrawFirst = preview.provide(() => 1);
    const withdrawSecond = preview.provide(() => 2);

    withdrawFirst();
    const afterStaleWithdraw = preview.breachCount(DRAFT);
    withdrawSecond();

    expect(afterStaleWithdraw).toBe(2);
    expect(preview.breachCount(DRAFT)).toBeNull();
  });
});
