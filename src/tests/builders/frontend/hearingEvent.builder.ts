import type {
  HearingEvent,
  HearingEventTag,
  HearingPhase,
  TribunalRole,
} from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

/** A statement of the clerk dispatching the four lots, 10 s into the hearing. */
export class HearingEventBuilder extends EntityBuilder<Mutable<HearingEvent>, HearingEvent> {
  constructor() {
    super({
      id: 'evt-1',
      timestamp: '2026-11-30T12:00:10Z',
      phase: 'opening',
      sender: 'greffe',
      recipients: ['lot:bugs', 'lot:architecture', 'lot:lisibilite', 'lot:tests'],
      tag: 'DISPATCH',
      text: 'Audience ouverte sur !4918.',
    });
  }

  withId(id: string): this {
    this.props.id = id;
    return this;
  }

  at(timestamp: string): this {
    this.props.timestamp = timestamp;
    return this;
  }

  inPhase(phase: HearingPhase): this {
    this.props.phase = phase;
    return this;
  }

  from(sender: TribunalRole): this {
    this.props.sender = sender;
    return this;
  }

  to(recipients: readonly TribunalRole[]): this {
    this.props.recipients = [...recipients];
    return this;
  }

  taggedAs(tag: HearingEventTag): this {
    this.props.tag = tag;
    return this;
  }

  saying(text: string): this {
    this.props.text = text;
    return this;
  }

  build(): HearingEvent {
    return structuredClone(this.props);
  }
}
