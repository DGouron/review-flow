import type {
  EmberMemory,
  EmberMemoryTurn,
} from '@/modules/ember-chat/entities/emberMemory/emberMemory.schema.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class EmberMemoryTurnBuilder extends EntityBuilder<EmberMemoryTurn, EmberMemoryTurn> {
  constructor() {
    super({
      question: 'Quel projet régresse le vendredi ?',
      answer: 'Le projet X régresse chaque vendredi.',
    });
  }

  withQuestion(question: EmberMemoryTurn['question']): this {
    this.props.question = question;
    return this;
  }

  withAnswer(answer: EmberMemoryTurn['answer']): this {
    this.props.answer = answer;
    return this;
  }

  build(): EmberMemoryTurn {
    return structuredClone(this.props);
  }
}

export class EmberMemoryBuilder extends EntityBuilder<EmberMemory, EmberMemory> {
  constructor() {
    super({ turns: [new EmberMemoryTurnBuilder().build()], insights: [] });
  }

  withTurns(turns: EmberMemory['turns']): this {
    this.props.turns = structuredClone(turns);
    return this;
  }

  withInsights(insights: EmberMemory['insights']): this {
    this.props.insights = structuredClone(insights);
    return this;
  }

  build(): EmberMemory {
    return structuredClone(this.props);
  }
}
