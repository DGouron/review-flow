import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, it, expect, beforeEach, afterEach } from 'vitest';

import { FilesystemTokenUsageGateway } from '@/modules/token-accounting/interface-adapters/gateways/tokenUsage/tokenUsage.filesystem.gateway.js';
import { TokenUsageRecordBuilder } from '@/tests/builders/tokenUsage.builder.js';

describe('FilesystemTokenUsageGateway', () => {
  let tempDir: string;
  let gateway: FilesystemTokenUsageGateway;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'reviewflow-test-'));
    gateway = new FilesystemTokenUsageGateway();
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it('should record and load a single record (roundtrip)', async () => {
    const record = new TokenUsageRecordBuilder().withLocalPath(tempDir).build();

    await gateway.record(record);
    const loaded = await gateway.loadAll(tempDir);

    expect(loaded).toHaveLength(1);
    expect(loaded[0]).toEqual(record);
  });

  it('should record multiple records and load all', async () => {
    const record1 = new TokenUsageRecordBuilder().withJobId('job-1').withLocalPath(tempDir).build();
    const record2 = new TokenUsageRecordBuilder().withJobId('job-2').withLocalPath(tempDir).build();
    const record3 = new TokenUsageRecordBuilder().withJobId('job-3').withLocalPath(tempDir).build();

    await gateway.record(record1);
    await gateway.record(record2);
    await gateway.record(record3);

    const loaded = await gateway.loadAll(tempDir);
    expect(loaded).toHaveLength(3);
  });

  it('should return empty array when file does not exist', async () => {
    const loaded = await gateway.loadAll(tempDir);
    expect(loaded).toEqual([]);
  });

  it('should silently skip invalid lines in file', async () => {
    const { writeFileSync, mkdirSync } = await import('node:fs');
    const dir = join(tempDir, '.claude', 'reviews');
    mkdirSync(dir, { recursive: true });
    const validRecord = new TokenUsageRecordBuilder().withLocalPath(tempDir).build();
    const invalidLine = 'not valid json';
    const validLine = JSON.stringify(validRecord);
    writeFileSync(join(dir, 'usage.jsonl'), `${invalidLine}\n${validLine}\n`);

    const loaded = await gateway.loadAll(tempDir);

    expect(loaded).toHaveLength(1);
    expect(loaded[0]).toEqual(validRecord);
  });

  it('should create directory if it does not exist', async () => {
    const record = new TokenUsageRecordBuilder().withLocalPath(tempDir).build();

    await expect(gateway.record(record)).resolves.not.toThrow();

    const loaded = await gateway.loadAll(tempDir);
    expect(loaded).toHaveLength(1);
  });
});
