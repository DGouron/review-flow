import type { ChangedFile } from '@/modules/shared-kernel/entities/diffSizeGate/diffSizeGate.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class ChangedFileBuilder extends EntityBuilder<ChangedFile, ChangedFile> {
  constructor() {
    super({ path: 'src/example.ts', additions: 50, deletions: 10 });
  }

  withPath(path: ChangedFile['path']): this {
    this.props.path = path;
    return this;
  }

  withAdditions(additions: ChangedFile['additions']): this {
    this.props.additions = additions;
    return this;
  }

  withDeletions(deletions: ChangedFile['deletions']): this {
    this.props.deletions = deletions;
    return this;
  }

  build(): ChangedFile {
    return structuredClone(this.props);
  }
}
