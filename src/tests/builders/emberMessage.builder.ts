import type { EmberMessage } from '@/modules/ember-chat/entities/emberMessage/emberMessage.schema.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

export class EmberMessageBuilder extends EntityBuilder<EmberMessage, EmberMessage> {
  constructor() {
    super({ question: 'Quel projet a le pire score moyen cette semaine ?' });
  }

  withQuestion(question: EmberMessage['question']): this {
    this.props.question = question;
    return this;
  }

  build(): EmberMessage {
    return structuredClone(this.props);
  }
}
