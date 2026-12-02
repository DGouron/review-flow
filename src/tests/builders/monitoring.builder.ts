import type { ProcessRecord } from '@/modules/runtime-monitoring/entities/resourceUsage/resourceUsage.js';
import type { ServerRuntime } from '@/modules/runtime-monitoring/entities/resourceUsage/serverRuntime.gateway.js';
import type { ReviewSession } from '@/modules/runtime-monitoring/entities/reviewSession/reviewSessionListing.gateway.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

const MEGABYTE = 1024 * 1024;

export class ServerRuntimeBuilder extends EntityBuilder<ServerRuntime, ServerRuntime> {
  constructor() {
    super({
      pid: 1234,
      uptimeSeconds: 3600,
      memory: {
        rssBytes: 200 * MEGABYTE,
        heapUsedBytes: 80 * MEGABYTE,
        heapTotalBytes: 120 * MEGABYTE,
      },
      cpuTimeMilliseconds: 10_000,
      sampledAtMilliseconds: 1_000_000,
      host: {
        loadAverage: { oneMinute: 0.5, fiveMinutes: 0.4, fifteenMinutes: 0.3 },
        totalMemoryBytes: 8192 * MEGABYTE,
        freeMemoryBytes: 2048 * MEGABYTE,
      },
    });
  }

  withUptimeSeconds(uptimeSeconds: ServerRuntime['uptimeSeconds']): this {
    this.props.uptimeSeconds = uptimeSeconds;
    return this;
  }

  withMemory(memory: ServerRuntime['memory']): this {
    this.props.memory = structuredClone(memory);
    return this;
  }

  withCpuTimeMilliseconds(cpuTimeMilliseconds: ServerRuntime['cpuTimeMilliseconds']): this {
    this.props.cpuTimeMilliseconds = cpuTimeMilliseconds;
    return this;
  }

  withSampledAtMilliseconds(sampledAtMilliseconds: ServerRuntime['sampledAtMilliseconds']): this {
    this.props.sampledAtMilliseconds = sampledAtMilliseconds;
    return this;
  }

  build(): ServerRuntime {
    return structuredClone(this.props);
  }
}

export class ProcessRecordBuilder extends EntityBuilder<ProcessRecord, ProcessRecord> {
  constructor() {
    super({
      pid: 4100,
      parentPid: 1,
      cpuTimeMilliseconds: 0,
      memoryBytes: 10 * MEGABYTE,
    });
  }

  withPid(pid: ProcessRecord['pid']): this {
    this.props.pid = pid;
    return this;
  }

  withParentPid(parentPid: ProcessRecord['parentPid']): this {
    this.props.parentPid = parentPid;
    return this;
  }

  withCpuTimeMilliseconds(cpuTimeMilliseconds: ProcessRecord['cpuTimeMilliseconds']): this {
    this.props.cpuTimeMilliseconds = cpuTimeMilliseconds;
    return this;
  }

  withMemoryBytes(memoryBytes: ProcessRecord['memoryBytes']): this {
    this.props.memoryBytes = memoryBytes;
    return this;
  }

  build(): ProcessRecord {
    return structuredClone(this.props);
  }
}

export class ReviewSessionBuilder extends EntityBuilder<ReviewSession, ReviewSession> {
  constructor() {
    super({
      sessionId: 'a1b2c3d4',
      worktree: 'github-acme-app-1526',
      mainPid: 4100,
      startedAt: '2026-11-26T09:00:00.000Z',
    });
  }

  withSessionId(sessionId: ReviewSession['sessionId']): this {
    this.props.sessionId = sessionId;
    return this;
  }

  withWorktree(worktree: ReviewSession['worktree']): this {
    this.props.worktree = worktree;
    return this;
  }

  withMainPid(mainPid: ReviewSession['mainPid']): this {
    this.props.mainPid = mainPid;
    return this;
  }

  build(): ReviewSession {
    return structuredClone(this.props);
  }
}
