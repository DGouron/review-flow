import { dashboardStaticRoots } from '@/main/dashboardStaticRoots.js';

describe('dashboardStaticRoots', () => {
  it('serves the built dashboard only when running from the build', () => {
    expect(dashboardStaticRoots('/opt/reviewflow/dist/main')).toEqual([
      '/opt/reviewflow/dist/dashboard',
    ]);
  });

  it('serves the legacy sources first, then the frontend build, when running from the sources', () => {
    expect(dashboardStaticRoots('/home/dev/reviewflow/src/main')).toEqual([
      '/home/dev/reviewflow/src/dashboard',
      '/home/dev/reviewflow/dist/dashboard',
    ]);
  });
});
