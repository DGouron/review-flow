import { describe, expect, it } from 'vitest';

import { markdownToHtml } from '@/frontend/shared/format/markdown.js';

function render(markdown: string): string {
  return markdownToHtml(markdown).toString();
}

describe('markdownToHtml against hostile text', () => {
  it('escapes quotes so no text can close an attribute', () => {
    expect(render(`He said "hi" and it's fine`)).toBe(
      '<p>He said &quot;hi&quot; and it&#39;s fine</p>',
    );
  });

  it('keeps a safe http link, opened in a new tab without access to the opener', () => {
    expect(render('[docs](https://example.com/a?x=1&y=2)')).toBe(
      '<p><a href="https://example.com/a?x=1&amp;y=2" target="_blank" rel="noopener noreferrer">docs</a></p>',
    );
  });

  it('neutralises a javascript: link', () => {
    expect(render('[click](javascript:alert(document.cookie))')).toContain('href="#"');
    expect(render('[click](JavaScript:alert(1))')).not.toContain('alert');
  });

  it('neutralises data: and other non-http targets', () => {
    expect(render('[x](data:text/html,<script>alert(1)</script>)')).toContain('href="#"');
    expect(render('[x](vbscript:msgbox(1))')).toContain('href="#"');
  });

  it('cannot inject an attribute through the link target', () => {
    const markup = render('[x](https://a" onmouseover="alert(1))');

    expect(markup).not.toContain('onmouseover="');
    expect(markup).not.toMatch(/<a [^>]*\son\w+=/);
  });

  it('cannot inject an attribute through the link text', () => {
    const markup = render('[" onclick="alert(1)](https://example.com)');

    expect(markup).not.toMatch(/<a [^>]*\sonclick=/);
    expect(markup).toContain('>&quot; onclick=&quot;alert(1)</a>');
  });

  it('never lets raw tags through, even inside a code block', () => {
    const markup = render('```html\n<img src=x onerror=alert(1)>\n```');

    expect(markup).not.toContain('<img');
    expect(markup).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });
});
