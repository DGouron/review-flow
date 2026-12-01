import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import { FileSystemTeamIntelligenceStateGateway } from '@/modules/statistics-insights/interface-adapters/gateways/fileSystem/teamIntelligenceState.fileSystem.gateway.js';

describe('FileSystemTeamIntelligenceStateGateway', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('returns empty state when file does not exist and persists updates round-trip', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ti-state-'));
    tempDirs.push(dir);
    const gateway = new FileSystemTeamIntelligenceStateGateway();

    const initial = gateway.load(dir);
    expect(initial.coReviewerPairings).toEqual({});
    expect(initial.appliedPatternIds).toEqual([]);

    gateway.save(dir, {
      coReviewerPairings: { checkout: 'hugo' },
      appliedPatternIds: ['security'],
      updatedAt: '2026-11-30T12:00:00.000Z',
    });

    expect(gateway.load(dir)).toEqual({
      coReviewerPairings: { checkout: 'hugo' },
      appliedPatternIds: ['security'],
      updatedAt: '2026-11-30T12:00:00.000Z',
    });
  });

  it('falls back to empty state on corrupt JSON', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ti-state-corrupt-'));
    tempDirs.push(dir);
    const gateway = new FileSystemTeamIntelligenceStateGateway();
    gateway.save(dir, {
      coReviewerPairings: {},
      appliedPatternIds: [],
      updatedAt: '2026-11-30T12:00:00.000Z',
    });
    writeFileSync(join(dir, '.claude', 'reviews', 'team-intelligence.json'), '{not-json', 'utf-8');

    expect(gateway.load(dir).appliedPatternIds).toEqual([]);
  });
});
