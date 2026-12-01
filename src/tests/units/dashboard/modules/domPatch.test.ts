import { describe, expect, it } from 'vitest';

import { setHtmlIfChanged } from '@/dashboard/modules/domPatch.js';

function createTrackedElement(initialHtml = ''): {
  element: { innerHTML: string };
  writeCount: () => number;
} {
  let content = initialHtml;
  let writes = 0;
  const element = {
    get innerHTML(): string {
      return content;
    },
    set innerHTML(nextContent: string) {
      writes += 1;
      content = nextContent;
    },
  };
  return { element, writeCount: () => writes };
}

describe('setHtmlIfChanged', () => {
  it('returns false when the element is null', () => {
    expect(setHtmlIfChanged(null, '<p>hello</p>')).toBe(false);
  });

  it('writes innerHTML and returns true when content differs from current markup', () => {
    const { element, writeCount } = createTrackedElement();

    const changed = setHtmlIfChanged(element, '<p>first</p>');

    expect(changed).toBe(true);
    expect(element.innerHTML).toBe('<p>first</p>');
    expect(writeCount()).toBe(1);
  });

  it('skips innerHTML write and returns false when called repeatedly with identical markup', () => {
    const { element, writeCount } = createTrackedElement();

    setHtmlIfChanged(element, '<button>Approve</button>');
    const secondChanged = setHtmlIfChanged(element, '<button>Approve</button>');
    const thirdChanged = setHtmlIfChanged(element, '<button>Approve</button>');

    expect(secondChanged).toBe(false);
    expect(thirdChanged).toBe(false);
    expect(writeCount()).toBe(1);
  });

  it('writes innerHTML again when the markup changes', () => {
    const { element, writeCount } = createTrackedElement();

    setHtmlIfChanged(element, '<span>1</span>');
    const changed = setHtmlIfChanged(element, '<span>2</span>');

    expect(changed).toBe(true);
    expect(element.innerHTML).toBe('<span>2</span>');
    expect(writeCount()).toBe(2);
  });

  it('skips writing when an untouched element already holds the exact target markup', () => {
    const { element, writeCount } = createTrackedElement('');

    const changed = setHtmlIfChanged(element, '');

    expect(changed).toBe(false);
    expect(writeCount()).toBe(0);
  });

  it('tracks separate elements independently', () => {
    const first = createTrackedElement();
    const second = createTrackedElement();

    expect(setHtmlIfChanged(first.element, '<div>same</div>')).toBe(true);
    expect(setHtmlIfChanged(second.element, '<div>same</div>')).toBe(true);
    expect(setHtmlIfChanged(first.element, '<div>same</div>')).toBe(false);
    expect(first.writeCount()).toBe(1);
    expect(second.writeCount()).toBe(1);
  });
});
