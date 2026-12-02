import { readFieldValues } from '@/frontend/shared/foundation/elementSeam.js';

type StubField = { name: string; type: string; value: string; checked: boolean };

function formWith(fields: StubField[]): unknown {
  return {
    querySelectorAll: (selector: string) =>
      fields.filter((field) => selector === `[name="${field.name}"]`),
  };
}

describe('readFieldValues', () => {
  it('reads the value of a text field', () => {
    const form = formWith([{ name: 'value', type: 'text', value: '/home/u/api', checked: false }]);

    expect(readFieldValues(form, 'value')).toEqual(['/home/u/api']);
  });

  it('keeps only the checked boxes, in document order', () => {
    const form = formWith([
      { name: 'value', type: 'checkbox', value: 'solid', checked: true },
      { name: 'value', type: 'checkbox', value: 'clean-code', checked: false },
      { name: 'value', type: 'checkbox', value: 'testing', checked: true },
      { name: 'other', type: 'checkbox', value: 'ignored', checked: true },
    ]);

    expect(readFieldValues(form, 'value')).toEqual(['solid', 'testing']);
  });

  it('answers no value for anything that is not a form with fields', () => {
    expect(readFieldValues(null, 'value')).toEqual([]);
    expect(readFieldValues({ closest: () => null }, 'value')).toEqual([]);
    expect(readFieldValues({ querySelectorAll: () => null }, 'value')).toEqual([]);
    expect(readFieldValues({ querySelectorAll: () => [null, { value: 4 }] }, 'value')).toEqual([]);
  });
});
