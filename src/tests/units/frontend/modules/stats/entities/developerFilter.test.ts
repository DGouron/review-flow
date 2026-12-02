import {
  ALL_DEVELOPERS,
  developersOf,
  reviewsOfDeveloper,
} from '@/frontend/modules/stats/entities/developerFilter.js';
import { ReviewRecordBuilder } from '@/tests/builders/frontend/reviewRecord.builder.js';

describe('developer filter', () => {
  const reviews = [
    new ReviewRecordBuilder().assignedBy('zoe').build(),
    new ReviewRecordBuilder().assignedBy('alice').build(),
    new ReviewRecordBuilder().assignedBy(null).build(),
    new ReviewRecordBuilder().assignedBy('').build(),
    new ReviewRecordBuilder().assignedBy('zoe').build(),
  ];

  it('lists each reviewer once, sorted, skipping unassigned reviews', () => {
    expect(developersOf(reviews)).toEqual(['alice', 'zoe']);
  });

  it('keeps every review for "all" and only the reviewer reviews otherwise', () => {
    expect(reviewsOfDeveloper(reviews, ALL_DEVELOPERS)).toHaveLength(5);
    expect(reviewsOfDeveloper(reviews, 'zoe')).toHaveLength(2);
  });
});
