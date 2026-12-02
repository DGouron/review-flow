import {
  projectPathOfQuery,
  statsPageLocationOf,
} from '@/frontend/modules/stats/entities/statsProject.js';

describe('projectPathOfQuery', () => {
  it('reads the decoded project path of the query', () => {
    expect(projectPathOfQuery('?path=%2Frepo%2Fa%20b')).toBe('/repo/a b');
  });

  it('answers no project for a missing or empty path', () => {
    expect(projectPathOfQuery('')).toBeNull();
    expect(projectPathOfQuery('?path=')).toBeNull();
  });
});

describe('statsPageLocationOf', () => {
  it('points the stats route at the encoded project path', () => {
    expect(statsPageLocationOf('/repo/a b')).toBe('/stats?path=%2Frepo%2Fa%20b');
  });
});
