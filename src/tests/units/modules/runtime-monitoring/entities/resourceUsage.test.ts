import { describe, expect, it } from 'vitest';

import {
  cpuPercentBetween,
  measureProcessTree,
} from '@/modules/runtime-monitoring/entities/resourceUsage/resourceUsage.js';
import { ProcessRecordBuilder } from '@/tests/builders/monitoring.builder.js';

describe('measureProcessTree', () => {
  const processes = [
    new ProcessRecordBuilder()
      .withPid(1)
      .withParentPid(0)
      .withCpuTimeMilliseconds(99)
      .withMemoryBytes(99)
      .build(),
    new ProcessRecordBuilder()
      .withPid(10)
      .withParentPid(1)
      .withCpuTimeMilliseconds(100)
      .withMemoryBytes(1000)
      .build(),
    new ProcessRecordBuilder()
      .withPid(11)
      .withParentPid(10)
      .withCpuTimeMilliseconds(20)
      .withMemoryBytes(200)
      .build(),
    new ProcessRecordBuilder()
      .withPid(12)
      .withParentPid(11)
      .withCpuTimeMilliseconds(3)
      .withMemoryBytes(30)
      .build(),
    new ProcessRecordBuilder()
      .withPid(20)
      .withParentPid(1)
      .withCpuTimeMilliseconds(7)
      .withMemoryBytes(70)
      .build(),
  ];

  it('sums the root process and all its descendants', () => {
    expect(measureProcessTree(10, processes)).toEqual({
      processCount: 3,
      memoryBytes: 1230,
      cpuTimeMilliseconds: 123,
    });
  });

  it('measures a lone process', () => {
    expect(measureProcessTree(20, processes)).toEqual({
      processCount: 1,
      memoryBytes: 70,
      cpuTimeMilliseconds: 7,
    });
  });

  it('returns null when the root process is gone', () => {
    expect(measureProcessTree(42, processes)).toBeNull();
  });

  it('does not loop on a process that claims to be its own parent', () => {
    const selfParent = [
      new ProcessRecordBuilder().withPid(5).withParentPid(5).withMemoryBytes(10).build(),
    ];

    expect(measureProcessTree(5, selfParent)?.processCount).toBe(1);
  });
});

describe('cpuPercentBetween', () => {
  it('is unknown without a previous sample', () => {
    expect(
      cpuPercentBetween(null, { cpuTimeMilliseconds: 500, sampledAtMilliseconds: 1000 }),
    ).toBeNull();
  });

  it('is the CPU time consumed over the elapsed time, in percent of one core', () => {
    expect(
      cpuPercentBetween(
        { cpuTimeMilliseconds: 1000, sampledAtMilliseconds: 10_000 },
        { cpuTimeMilliseconds: 1500, sampledAtMilliseconds: 11_000 },
      ),
    ).toBe(50);
  });

  it('can exceed 100 percent on several cores', () => {
    expect(
      cpuPercentBetween(
        { cpuTimeMilliseconds: 0, sampledAtMilliseconds: 0 },
        { cpuTimeMilliseconds: 2000, sampledAtMilliseconds: 1000 },
      ),
    ).toBe(200);
  });

  it('rounds to one decimal', () => {
    expect(
      cpuPercentBetween(
        { cpuTimeMilliseconds: 0, sampledAtMilliseconds: 0 },
        { cpuTimeMilliseconds: 1, sampledAtMilliseconds: 3 },
      ),
    ).toBe(33.3);
  });

  it('is unknown when no time elapsed', () => {
    const sample = { cpuTimeMilliseconds: 10, sampledAtMilliseconds: 10 };

    expect(cpuPercentBetween(sample, sample)).toBeNull();
  });

  it('never goes negative when the CPU counter went backwards', () => {
    expect(
      cpuPercentBetween(
        { cpuTimeMilliseconds: 500, sampledAtMilliseconds: 0 },
        { cpuTimeMilliseconds: 100, sampledAtMilliseconds: 1000 },
      ),
    ).toBe(0);
  });
});
