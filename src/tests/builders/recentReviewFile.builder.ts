import type { ReviewFileInfo } from '@/modules/review-execution/entities/review/reviewFile.gateway.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class RecentReviewFileBuilder extends EntityBuilder<ReviewFileInfo, ReviewFileInfo> {
  constructor() {
    super({
      filename: '2026-05-25-MR-100.md',
      path: '/repos/sample-project/.claude/reviews/2026-05-25-MR-100.md',
      date: '2026-05-25',
      mrNumber: '100',
      type: 'MR',
      size: 4096,
      mtime: '2026-05-25T12:00:00.000Z',
      title: 'feat: sample review',
    });
  }

  withFilename(filename: ReviewFileInfo['filename']): this {
    this.props.filename = filename;
    return this;
  }

  withPath(path: ReviewFileInfo['path']): this {
    this.props.path = path;
    return this;
  }

  withMrNumber(mrNumber: ReviewFileInfo['mrNumber']): this {
    this.props.mrNumber = mrNumber;
    return this;
  }

  withType(type: ReviewFileInfo['type']): this {
    this.props.type = type;
    return this;
  }

  withMtime(mtime: ReviewFileInfo['mtime']): this {
    this.props.mtime = mtime;
    return this;
  }

  withTitle(title: ReviewFileInfo['title']): this {
    this.props.title = title;
    return this;
  }

  withoutTitle(): this {
    this.props.title = undefined;
    return this;
  }

  build(): ReviewFileInfo {
    return structuredClone(this.props);
  }
}
