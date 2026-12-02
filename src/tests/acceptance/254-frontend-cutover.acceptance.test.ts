import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { dashboardStaticRoots } from '@/main/dashboardStaticRoots.js';
import { createServer } from '@/main/server.js';
import { ConfigBuilder } from '@/tests/builders/config.builder.js';

describe('SPEC-254 — frontend cutover', () => {
  let server: Awaited<ReturnType<typeof createServer>>;

  beforeAll(async () => {
    server = await createServer({ config: new ConfigBuilder().build() });
  });

  afterAll(async () => {
    await server.close();
  });

  describe('Rule: the redirects are unchanged', () => {
    it.each([
      ['/', '/dashboard/'],
      ['/setup', '/dashboard/setup.html'],
      ['/stats?path=%2Fa%20b', '/dashboard/stats.html?path=%2Fa%20b'],
    ])('%s redirects to %s', async (url, location) => {
      const response = await server.inject({ method: 'GET', url });

      expect(response.statusCode).toBe(302);
      expect(response.headers.location).toBe(location);
    });
  });

  describe('Rule: the static assets keep their URLs', () => {
    it.each([
      ['/dashboard/styles.css', 'text/css'],
      ['/dashboard/shell.css', 'text/css'],
      ['/dashboard/vendor/lucide-local.js', 'application/javascript'],
      ['/dashboard/vendor/anime.esm.min.js', 'application/javascript'],
    ])('%s is served', async (url, contentType) => {
      const response = await server.inject({ method: 'GET', url });

      expect(response.statusCode).toBe(200);
      expect(response.headers['content-type']).toContain(contentType);
    });
  });

  describe('Rule: one served folder from the build, public files first from the sources', () => {
    it('serves dist/dashboard alone from the build', () => {
      expect(dashboardStaticRoots('/opt/reviewflow/dist/main')).toEqual([
        '/opt/reviewflow/dist/dashboard',
      ]);
    });

    it('serves src/frontend/public then dist/dashboard from the sources', () => {
      expect(dashboardStaticRoots('/home/dev/reviewflow/src/main')).toEqual([
        '/home/dev/reviewflow/src/frontend/public',
        '/home/dev/reviewflow/dist/dashboard',
      ]);
    });
  });

  describe('Rule: the legacy dashboard is gone', () => {
    it('has no src/dashboard folder and the index page lives in src/frontend', () => {
      expect(existsSync(join(process.cwd(), 'src', 'dashboard'))).toBe(false);
      expect(existsSync(join(process.cwd(), 'src', 'frontend', 'index.html'))).toBe(true);
      expect(existsSync(join(process.cwd(), 'src', 'frontend', 'app.html'))).toBe(false);
    });
  });
});
