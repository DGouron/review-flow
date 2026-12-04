import { z } from 'zod';

import {
  QUALITY_GRADES,
  type QualityGrade,
  type ReviewVerdict,
  verdictOfCounts,
  worstGrade,
} from '@/modules/shared-kernel/entities/reviewVerdict/reviewVerdict.js';

export const VERDICT_DIMENSIONS = [
  'fiabilite',
  'securite',
  'conception',
  'lisibilite',
  'tests',
  'sante',
] as const;
export type VerdictDimension = (typeof VERDICT_DIMENSIONS)[number];

const SEVERITIES = ['blocking', 'important', 'suggestion', 'note'] as const;

/** One word the [REVIEW_STATS] marker can carry: none of its separators. */
const LOT_ID_PATTERN = /^[^\s:;,()[\]]+$/;

const verdictFindingSchema = z.object({
  dimension: z.enum(VERDICT_DIMENSIONS),
  severity: z.enum(SEVERITIES),
  ruling: z.enum(['maintained', 'withdrawn', 'boy-scout', 'out-of-scope']),
  origin: z.enum(['introduced', 'preexisting']).default('introduced'),
  /** The lot that raised the finding, in an orchestrated review. */
  lot: z
    .string()
    .transform((lot) => lot.replace(/^lot:/, ''))
    .pipe(z.string().regex(LOT_ID_PATTERN, 'a lot id is one word, like bugs or tests'))
    .nullable()
    .default(null),
  /** The severity the lot asked, before the arbiter ruled. */
  severityAsked: z.enum(SEVERITIES).nullable().default(null),
});
export type VerdictFinding = z.infer<typeof verdictFindingSchema>;

export const verdictRecordInputSchema = z.object({
  findings: z.array(verdictFindingSchema),
  health: z.enum(QUALITY_GRADES).optional(),
  outcome: z.enum(['completed', 'stopped', 'incomplete']).default('completed'),
});
export type VerdictRecordInput = z.input<typeof verdictRecordInputSchema>;

export type LotOutcome = {
  lot: string;
  raised: number;
  kept: number;
  withdrawn: number;
  lowered: number;
};

export interface VerdictRecord {
  verdict: ReviewVerdict;
  grade: QualityGrade;
  levels: Record<VerdictDimension, QualityGrade>;
  counts: { blocking: number; warnings: number; suggestions: number; preexisting: number };
  lots: LotOutcome[];
  marker: string;
}

const GRADE_OF_SEVERITY: Record<VerdictFinding['severity'], QualityGrade> = {
  blocking: 'D',
  important: 'C',
  suggestion: 'B',
  note: 'A',
};

/** A boy-scout finding is retained: the author fixes it in this pull request. */
function isRetained(finding: VerdictFinding): boolean {
  return finding.ruling === 'maintained' || finding.ruling === 'boy-scout';
}

function wasLowered(finding: VerdictFinding): boolean {
  return (
    finding.severityAsked !== null &&
    SEVERITIES.indexOf(finding.severity) > SEVERITIES.indexOf(finding.severityAsked)
  );
}

function lotOutcomesOf(findings: readonly VerdictFinding[]): LotOutcome[] {
  const lots = [...new Set(findings.flatMap((finding) => (finding.lot ? [finding.lot] : [])))];
  return lots.map((lot) => {
    const raised = findings.filter((finding) => finding.lot === lot);
    const kept = raised.filter(isRetained);
    return {
      lot,
      raised: raised.length,
      kept: kept.length,
      withdrawn: raised.filter((finding) => finding.ruling === 'withdrawn').length,
      lowered: kept.filter(wasLowered).length,
    };
  });
}

function levelOf(
  dimension: VerdictDimension,
  retained: readonly VerdictFinding[],
  health: QualityGrade | undefined,
): QualityGrade {
  const grades = retained
    .filter((finding) => finding.dimension === dimension)
    .map((finding) => GRADE_OF_SEVERITY[finding.severity]);
  if (dimension === 'sante' && health) grades.push(health);
  return worstGrade(grades) ?? 'A';
}

function lotsSegmentOf(lots: readonly LotOutcome[]): string {
  if (lots.length === 0) return '';
  const tallies = lots.map(
    ({ lot, raised, kept, withdrawn, lowered }) =>
      `${lot}(raised=${raised},kept=${kept},withdrawn=${withdrawn},lowered=${lowered})`,
  );
  return `:lots=${tallies.join(';')}`;
}

function markerOf(record: Omit<VerdictRecord, 'marker'>): string {
  const { counts, verdict, grade, levels, lots } = record;
  const levelsSegment = VERDICT_DIMENSIONS.map((dimension) => `${dimension}=${levels[dimension]}`);
  return (
    `[REVIEW_STATS:blocking=${counts.blocking}:warnings=${counts.warnings}` +
    `:suggestions=${counts.suggestions}:preexisting=${counts.preexisting}` +
    `:verdict=${verdict}:grade=${grade}:levels=${levelsSegment.join(',')}` +
    `${lotsSegmentOf(lots)}]`
  );
}

export function recordVerdict(rawInput: VerdictRecordInput): VerdictRecord {
  const input = verdictRecordInputSchema.parse(rawInput);
  const retained = input.findings.filter(isRetained);
  const countOf = (severity: VerdictFinding['severity']): number =>
    retained.filter((finding) => finding.severity === severity).length;

  const counts = {
    blocking: countOf('blocking'),
    warnings: countOf('important'),
    suggestions: countOf('suggestion'),
    preexisting: retained.filter((finding) => finding.origin === 'preexisting').length,
  };
  const level = (dimension: VerdictDimension): QualityGrade =>
    levelOf(dimension, retained, input.health);
  const levels: Record<VerdictDimension, QualityGrade> = {
    fiabilite: level('fiabilite'),
    securite: level('securite'),
    conception: level('conception'),
    lisibilite: level('lisibilite'),
    tests: level('tests'),
    sante: level('sante'),
  };
  const grade = worstGrade(Object.values(levels)) ?? 'A';
  const verdict = input.outcome === 'completed' ? verdictOfCounts(counts) : input.outcome;

  const lots = lotOutcomesOf(input.findings);
  const marker = markerOf({ verdict, grade, levels, counts, lots });

  return { verdict, grade, levels, counts, lots, marker };
}
