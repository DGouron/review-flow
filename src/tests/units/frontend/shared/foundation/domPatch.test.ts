import { setHtmlIfChanged } from '@/frontend/shared/foundation/domPatch.js';
import { html } from '@/frontend/shared/foundation/html.js';

describe('setHtmlIfChanged', () => {
  it('writes markup that differs from the current content', () => {
    const element = { innerHTML: '' };

    expect(setHtmlIfChanged(element, html`<p>one</p>`)).toBe(true);
    expect(element.innerHTML).toBe('<p>one</p>');
  });

  it('skips a write identical to the last one', () => {
    let writes = 0;
    let content = '';
    const element = {
      get innerHTML() {
        return content;
      },
      set innerHTML(value: string) {
        writes += 1;
        content = value;
      },
    };

    setHtmlIfChanged(element, html`<p>same</p>`);
    const secondWrite = setHtmlIfChanged(element, html`<p>same</p>`);

    expect(secondWrite).toBe(false);
    expect(writes).toBe(1);
  });

  it('skips the first write when the element already holds the markup', () => {
    const element = { innerHTML: '<p>prerendered</p>' };

    expect(setHtmlIfChanged(element, html`<p>prerendered</p>`)).toBe(false);
  });

  it('writes again once the markup changes', () => {
    const element = { innerHTML: '' };
    setHtmlIfChanged(element, html`<p>one</p>`);

    expect(setHtmlIfChanged(element, html`<p>two</p>`)).toBe(true);
    expect(element.innerHTML).toBe('<p>two</p>');
  });

  it('ignores a missing element', () => {
    expect(setHtmlIfChanged(null, html`<p>one</p>`)).toBe(false);
  });
});
