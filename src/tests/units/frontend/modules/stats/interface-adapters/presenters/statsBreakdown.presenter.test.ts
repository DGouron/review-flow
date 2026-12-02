import { StatsBreakdownPresenter } from '@/frontend/modules/stats/interface-adapters/presenters/statsBreakdown.presenter.js';
import { statsTranslations } from '@/frontend/modules/stats/stats.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { StatsReportBuilder } from '@/tests/builders/frontend/statsReport.builder.js';

function present(builder: StatsReportBuilder, language: Language = 'en') {
  const translator = new DictionaryTranslator(language, [statsTranslations]);
  return new StatsBreakdownPresenter(translator).present(builder.build());
}

describe('StatsBreakdownPresenter', () => {
  it('draws one bar per grade, A first, sized by its share of the total', () => {
    expect(present(new StatsReportBuilder()).gradeBars).toEqual([
      { grade: 'A', widthPercent: 30, count: 30 },
      { grade: 'B', widthPercent: 50, count: 50 },
      { grade: 'C', widthPercent: 15, count: 15 },
      { grade: 'D', widthPercent: 5, count: 5 },
      { grade: 'E', widthPercent: 0, count: 0 },
    ]);
  });

  it('keeps every grade bar empty when nothing is graded', () => {
    const report = new StatsReportBuilder().withSummary({
      grades: { A: 0, B: 0, C: 0, D: 0, E: 0 },
    });

    expect(present(report).gradeBars.map((bar) => bar.widthPercent)).toEqual([0, 0, 0, 0, 0]);
  });

  it('sizes each category relative to the most frequent one, translated', () => {
    expect(present(new StatsReportBuilder(), 'fr').categories).toEqual({
      kind: 'bars',
      bars: [
        { categoryKey: 'logic', label: 'Logique', widthPercent: 100, count: 20 },
        { categoryKey: 'security', label: 'Sécurité', widthPercent: 25, count: 5 },
        { categoryKey: 'style', label: 'Style', widthPercent: 0, count: 0 },
      ],
    });
  });

  it('says so when no category has been recorded yet', () => {
    const empty = new StatsReportBuilder().withBugsByCategory({ isEmpty: true, bars: [] });
    const noBars = new StatsReportBuilder().withBugsByCategory({ isEmpty: false, bars: [] });

    expect(present(empty).categories).toEqual({
      kind: 'empty',
      message: 'No category data available',
    });
    expect(present(noBars, 'fr').categories).toEqual({
      kind: 'empty',
      message: 'Aucune donnée de catégorie disponible',
    });
  });

  it('breaks the code volume down with averages per merge request and the add/delete ratio', () => {
    expect(present(new StatsReportBuilder()).volume).toEqual({
      rows: [
        { modifier: 'commits', label: 'Commits', value: '312', average: '~3.1/MR' },
        { modifier: 'additions', label: 'Lines added', value: '+8 400', average: '~84.0/MR' },
        {
          modifier: 'deletions',
          label: 'Lines deleted',
          value: '−2 100',
          average: '~21.0/MR',
        },
        { modifier: 'net', label: 'Net lines', value: '6 300', average: '' },
      ],
      additionsPercent: 80,
      deletionsPercent: 20,
    });
  });

  it('leaves the averages out when unknown and the ratio empty without lines', () => {
    const report = new StatsReportBuilder().withSummary({
      averageCommits: '-',
      averageAdditions: '-',
      averageDeletions: '',
      totalAdditions: 0,
      totalDeletions: 0,
    });

    const volume = present(report, 'fr').volume;

    expect(volume.rows.map((row) => row.average)).toEqual(['', '', '', '']);
    expect(volume.rows[1].label).toBe('Lignes ajoutées');
    expect(volume.additionsPercent).toBe(0);
    expect(volume.deletionsPercent).toBe(0);
  });
});
