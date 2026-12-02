import type {
  ReviewBrief,
  ReviewBriefModelOutput,
} from '@/modules/review-brief/entities/reviewBrief/reviewBrief.schema.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class ReviewBriefModelOutputBuilder extends EntityBuilder<
  ReviewBriefModelOutput,
  ReviewBriefModelOutput
> {
  constructor() {
    super({
      what: 'Adds tax computation to invoices',
      problem: 'Invoices were issued without VAT',
      risks: ['Rounding differences on multi-line invoices'],
      toCheck: ['Totals of an invoice with three lines'],
      areas: ['billing'],
    });
  }

  withWhat(what: ReviewBriefModelOutput['what']): this {
    this.props.what = what;
    return this;
  }

  withProblem(problem: ReviewBriefModelOutput['problem']): this {
    this.props.problem = problem;
    return this;
  }

  withRisks(risks: ReviewBriefModelOutput['risks']): this {
    this.props.risks = structuredClone(risks);
    return this;
  }

  withToCheck(toCheck: ReviewBriefModelOutput['toCheck']): this {
    this.props.toCheck = structuredClone(toCheck);
    return this;
  }

  withAreas(areas: ReviewBriefModelOutput['areas']): this {
    this.props.areas = structuredClone(areas);
    return this;
  }

  build(): ReviewBriefModelOutput {
    return structuredClone(this.props);
  }
}

export class ReviewBriefBuilder extends EntityBuilder<ReviewBrief, ReviewBrief> {
  constructor() {
    super({
      ...new ReviewBriefModelOutputBuilder().build(),
      mrNumber: 42,
      headSha: 'aaa111',
      generatedAt: '2026-11-26T10:00:00.000Z',
      size: { additions: 15, deletions: 3, changedFiles: 2 },
    });
  }

  withWhat(what: ReviewBrief['what']): this {
    this.props.what = what;
    return this;
  }

  withHeadSha(headSha: ReviewBrief['headSha']): this {
    this.props.headSha = headSha;
    return this;
  }

  withGeneratedAt(generatedAt: ReviewBrief['generatedAt']): this {
    this.props.generatedAt = generatedAt;
    return this;
  }

  withSize(size: ReviewBrief['size']): this {
    this.props.size = structuredClone(size);
    return this;
  }

  build(): ReviewBrief {
    return structuredClone(this.props);
  }
}
