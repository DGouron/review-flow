import type {
  ReviewRequestCloseGateway,
  ReviewRequestCloseInput,
} from '@/modules/platform-integration/entities/reviewRequestClose/reviewRequestClose.gateway.js';

export class StubReviewRequestCloseGateway implements ReviewRequestCloseGateway {
  readonly calls: ReviewRequestCloseInput[] = [];
  private readonly failures = new Map<number, Error>();

  failFor(mrNumber: number, error: Error): this {
    this.failures.set(mrNumber, error);
    return this;
  }

  async close(input: ReviewRequestCloseInput): Promise<void> {
    this.calls.push(input);
    const error = this.failures.get(input.mrNumber);
    if (error) {
      throw error;
    }
  }
}
