import type { PidFileContent } from '@/shared/services/pidFileManager.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class PidFileContentBuilder extends EntityBuilder<PidFileContent, PidFileContent> {
  constructor() {
    super({ pid: 12345, startedAt: '2026-01-15T10:30:00.000Z', port: 3000 });
  }

  withPid(pid: PidFileContent['pid']): this {
    this.props.pid = pid;
    return this;
  }

  withStartedAt(startedAt: PidFileContent['startedAt']): this {
    this.props.startedAt = startedAt;
    return this;
  }

  withPort(port: PidFileContent['port']): this {
    this.props.port = port;
    return this;
  }

  build(): PidFileContent {
    return structuredClone(this.props);
  }
}
