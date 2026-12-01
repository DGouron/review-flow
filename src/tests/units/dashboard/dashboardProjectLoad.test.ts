import { beforeAll, describe, expect, it } from 'vitest';

import { extractFunctionBody, readDashboardPage } from '@/tests/helpers/inlineScript.js';

describe('dashboard project load', () => {
  let loadProjectConfig: string;

  beforeAll(() => {
    loadProjectConfig = extractFunctionBody(
      readDashboardPage('index.html'),
      'loadProjectConfigFromPath',
    );
  });

  it('finds the project load function', () => {
    expect(loadProjectConfig).not.toBe('');
  });

  it('never writes the global model setting when a project is opened', () => {
    expect(loadProjectConfig).not.toContain('changeModel(');
  });

  it('restarts the Courtroom poller once the project is known, so a reload on that view is not blank', () => {
    expect(loadProjectConfig).toMatch(
      /if \(activeView === 'tribunal'\) tribunalPoller\.start\(\);/,
    );
  });
});
