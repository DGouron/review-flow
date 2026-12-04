import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  recordVerdict,
  type VerdictRecordInput,
} from '@/modules/review-execution/entities/verdict/verdictRecord.js';
import { parseReviewOutput } from '@/modules/statistics-insights/entities/stats/reviewOutput.parser.js';

const repositoryRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

type Language = 'en' | 'fr';

const EXAMPLE_HEADING: Record<Language, string> = {
  en: '### Worked example',
  fr: '### Exemple travaillé',
};

const GRADE_WORD: Record<Language, string> = { en: 'grade', fr: 'niveau' };

const ONE_SECURITY_FINDING_ONE_NAMING_QUESTION: VerdictRecordInput = {
  findings: [
    { dimension: 'securite', severity: 'important', ruling: 'maintained' },
    { dimension: 'lisibilite', severity: 'suggestion', ruling: 'maintained' },
  ],
};

const ONE_THREAD_FIXED_ONE_STILL_OPEN: VerdictRecordInput = {
  findings: [
    { dimension: 'securite', severity: 'blocking', ruling: 'withdrawn' },
    { dimension: 'tests', severity: 'important', ruling: 'maintained' },
  ],
};

const SHIPPED_TEMPLATES: ReadonlyArray<{ template: string; findings: VerdictRecordInput }> = [
  { template: 'review-orchestrated', findings: ONE_SECURITY_FINDING_ONE_NAMING_QUESTION },
  { template: 'review-basic', findings: ONE_SECURITY_FINDING_ONE_NAMING_QUESTION },
  { template: 'review-with-agents', findings: ONE_SECURITY_FINDING_ONE_NAMING_QUESTION },
  { template: 'followup-basic', findings: ONE_THREAD_FIXED_ONE_STILL_OPEN },
];

const CASES = SHIPPED_TEMPLATES.flatMap(({ template, findings }) =>
  (['en', 'fr'] as const).map((language) => ({ template, language, findings })),
);

const MARKER_PLACEHOLDER = /^<!-- <[^>]*record_verdict[^>]*> -->$/m;

function templateOf(template: string, language: Language): string {
  return readFileSync(join(repositoryRoot, 'templates', language, template, 'SKILL.md'), 'utf-8');
}

function workedExampleOf(content: string, language: Language): string {
  const afterHeading = content.split(EXAMPLE_HEADING[language])[1] ?? '';
  const fenced = afterHeading.match(/^````markdown\n([\s\S]*?)\n````$/m);
  return fenced?.[1] ?? '';
}

function reportProducedBy(example: string, marker: string): string {
  return example.replace(MARKER_PLACEHOLDER, `<!-- ${marker} -->`);
}

describe('Review report rendered in Robert voice (spec 260)', () => {
  describe.each(CASES)('$language/$template', ({ template, language, findings }) => {
    const content = templateOf(template, language);
    const example = workedExampleOf(content, language);
    const record = recordVerdict(findings);
    const report = reportProducedBy(example, record.marker);

    it('ships a worked example of the report, ending on the marker placeholder', () => {
      expect(example).not.toBe('');
      expect(example).toMatch(MARKER_PLACEHOLDER);
      expect(report.trimEnd().split('\n').at(-1)).toBe(`<!-- ${record.marker} -->`);
    });

    it('keeps the stats the parser extracts from a report the template produces', () => {
      const parsed = parseReviewOutput(report);

      expect(parsed).toMatchObject({
        blocking: record.counts.blocking,
        warnings: record.counts.warnings,
        suggestions: record.counts.suggestions,
        verdict: record.verdict,
        grade: record.grade,
        levels: record.levels,
      });
    });

    it('opens on the decision, then folds the finding', () => {
      const decisionLine = example.split('\n').find((line) => line.startsWith('**')) ?? '';

      expect(decisionLine).toContain(`${GRADE_WORD[language]} ${record.grade}`);
      expect(example).toMatch(/<details>\n<summary>[^\n]+<\/summary>\n\n/);
    });

    it('speaks as Robert and brings nothing from another harness', () => {
      expect(content).toContain('Robert');
      expect(content).not.toMatch(/practicio|practivizio|asana|\bdave\b/i);
    });
  });
});
