import { describe, expect, it } from 'vitest';

import { projectNameOf } from '@/frontend/modules/teamIntelligence/entities/projectName.js';
import { RepositoryBuilder } from '@/tests/builders/frontend/repository.builder.js';

describe('projectNameOf', () => {
  it('names the project after its repository', () => {
    expect(projectNameOf('/repos/api', [new RepositoryBuilder().named('api').build()])).toBe('api');
  });

  it('falls back on the last segment of the path, then on the path itself', () => {
    expect(projectNameOf('/work/shop/', [])).toBe('shop');
    expect(projectNameOf('/', [])).toBe('/');
  });
});
