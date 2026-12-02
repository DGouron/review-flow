import {
  DEFAULT_TARGET_GRADE,
  gradeOfReviewEvent,
  gradeRank,
  parseQualityGrade,
  QUALITY_GRADES,
} from '@/frontend/shared/quality/qualityGrade.js';
import { GradedReviewEventBuilder } from '@/tests/builders/frontend/gradedReviewEvent.builder.js';

describe('quality grades', () => {
  it('ranks A highest and E lowest', () => {
    expect(QUALITY_GRADES.map(gradeRank)).toEqual([4, 3, 2, 1, 0]);
  });

  it('targets grade B when the project sets no threshold', () => {
    expect(DEFAULT_TARGET_GRADE).toBe('B');
  });

  it('parses a known grade and refuses anything else', () => {
    expect(parseQualityGrade('C')).toBe('C');
    expect(parseQualityGrade('F')).toBeNull();
    expect(parseQualityGrade(null)).toBeNull();
  });
});

function recordedBeforeVerdicts(): GradedReviewEventBuilder {
  return new GradedReviewEventBuilder().recordedBeforeVerdicts().withScore(7);
}

describe('gradeOfReviewEvent', () => {
  it('reads the recorded grade of an event that carries a verdict', () => {
    expect(gradeOfReviewEvent(new GradedReviewEventBuilder().withRecordedGrade('A').build())).toBe(
      'A',
    );
  });

  it('keeps an event whose verdict carries no grade ungraded', () => {
    expect(
      gradeOfReviewEvent(new GradedReviewEventBuilder().withRecordedGrade(null).build()),
    ).toBeNull();
  });

  it('derives the grade of an event recorded before verdicts from its counts', () => {
    expect(gradeOfReviewEvent(recordedBeforeVerdicts().withCounts(1, 3, 2).build())).toBe('D');
    expect(gradeOfReviewEvent(recordedBeforeVerdicts().withCounts(0, 2, 0).build())).toBe('C');
    expect(gradeOfReviewEvent(recordedBeforeVerdicts().withCounts(0, 0, 4).build())).toBe('B');
    expect(gradeOfReviewEvent(recordedBeforeVerdicts().withCounts(0, 0, 0).build())).toBe('A');
  });

  it('leaves an event recorded before verdicts without score ungraded', () => {
    expect(
      gradeOfReviewEvent(
        new GradedReviewEventBuilder().recordedBeforeVerdicts().withScore(null).build(),
      ),
    ).toBeNull();
  });
});
