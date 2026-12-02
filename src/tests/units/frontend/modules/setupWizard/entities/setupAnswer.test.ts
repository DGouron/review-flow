import { resolveAnswer } from '@/frontend/modules/setupWizard/entities/setupAnswer.js';
import { AwaitingInputEventBuilder } from '@/tests/builders/frontend/awaitingInputEvent.builder.js';

const OPTIONS = [
  { label: 'SOLID', value: 'solid' },
  { label: 'Testing', value: 'testing' },
];

describe('resolveAnswer', () => {
  it('text: answers the first field value, or an empty text', () => {
    const prompt = new AwaitingInputEventBuilder().build();

    expect(resolveAnswer(prompt, { source: 'fields', values: ['/home/u/api'] })).toEqual({
      kind: 'answer',
      answer: { kind: 'text', value: '/home/u/api' },
    });
    expect(resolveAnswer(prompt, { source: 'fields', values: [] })).toEqual({
      kind: 'answer',
      answer: { kind: 'text', value: '' },
    });
  });

  it('confirm: answers the clicked boolean', () => {
    const prompt = new AwaitingInputEventBuilder().asConfirm().build();

    expect(resolveAnswer(prompt, { source: 'confirmation', confirmed: false })).toEqual({
      kind: 'answer',
      answer: { kind: 'confirm', value: false },
    });
  });

  it('choice: answers an offered option, refuses any other', () => {
    const prompt = new AwaitingInputEventBuilder().asChoice(OPTIONS).build();

    expect(resolveAnswer(prompt, { source: 'option', value: 'testing' })).toEqual({
      kind: 'answer',
      answer: { kind: 'choice', value: 'testing' },
    });
    expect(resolveAnswer(prompt, { source: 'option', value: 'database' })).toEqual({
      kind: 'rejected',
      rejection: 'choiceNotOffered',
    });
    expect(resolveAnswer(prompt, { source: 'option', value: null })).toEqual({
      kind: 'rejected',
      rejection: 'choiceNotOffered',
    });
  });

  it('multi-select: answers the checked options, refuses any not offered', () => {
    const prompt = new AwaitingInputEventBuilder().asMultiSelect(OPTIONS).build();

    expect(resolveAnswer(prompt, { source: 'fields', values: ['solid', 'testing'] })).toEqual({
      kind: 'answer',
      answer: { kind: 'multiSelect', value: ['solid', 'testing'] },
    });
    expect(resolveAnswer(prompt, { source: 'fields', values: ['solid', 'database'] })).toEqual({
      kind: 'rejected',
      rejection: 'selectionNotOffered',
    });
  });

  it('ignores an input that does not match the prompt kind', () => {
    const confirm = new AwaitingInputEventBuilder().asConfirm().build();
    const text = new AwaitingInputEventBuilder().build();

    expect(resolveAnswer(confirm, { source: 'fields', values: [] })).toEqual({ kind: 'ignored' });
    expect(resolveAnswer(text, { source: 'option', value: 'x' })).toEqual({ kind: 'ignored' });
  });
});
