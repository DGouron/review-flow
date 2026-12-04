import {
  escapeHtml,
  html,
  sanitizeHttpUrl,
  trustedHtml,
} from '@/frontend/shared/foundation/html.js';

describe('escapeHtml', () => {
  it('escapes the five html-sensitive characters like the legacy helper', () => {
    expect(escapeHtml(`<script>&"'</script>`)).toBe(
      '&lt;script&gt;&amp;&quot;&#39;&lt;/script&gt;',
    );
  });

  it('renders nothing for null and empty text', () => {
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml('')).toBe('');
  });
});

describe('html', () => {
  it('escapes every interpolated value', () => {
    expect(html`<b>${`<script>&"'`}</b>`.toString()).toBe('<b>&lt;script&gt;&amp;&quot;&#39;</b>');
  });

  it('renders nothing for null, undefined and false', () => {
    expect(html`[${null}${undefined}${false}]`.toString()).toBe('[]');
  });

  it('renders numbers and true as text', () => {
    expect(html`${42} ${true}`.toString()).toBe('42 true');
  });

  it('does not escape nested fragments again', () => {
    const items = ['a', '<b>'];

    expect(html`<ul>${items.map((item) => html`<li>${item}</li>`)}</ul>`.toString()).toBe(
      '<ul><li>a</li><li>&lt;b&gt;</li></ul>',
    );
  });

  it('escapes every item of an array of plain values', () => {
    expect(html`${['<i>', 'ok']}`.toString()).toBe('&lt;i&gt;ok');
  });

  it('keeps trusted markup as is', () => {
    expect(html`<span>${trustedHtml('<svg></svg>')}</span>`.toString()).toBe(
      '<span><svg></svg></span>',
    );
  });
});

describe('sanitizeHttpUrl', () => {
  it('keeps http and https urls', () => {
    expect(sanitizeHttpUrl('https://gitlab.example.com/merge_requests/1')).toBe(
      'https://gitlab.example.com/merge_requests/1',
    );
    expect(sanitizeHttpUrl('http://localhost:3000/a')).toBe('http://localhost:3000/a');
  });

  it('resolves relative urls against the page origin', () => {
    expect(sanitizeHttpUrl('/dashboard/stats.html')).toBe('http://localhost/dashboard/stats.html');
  });

  it('replaces any other scheme, empty or invalid url by #', () => {
    expect(sanitizeHttpUrl('javascript:alert(1)')).toBe('#');
    expect(sanitizeHttpUrl(null)).toBe('#');
    expect(sanitizeHttpUrl('')).toBe('#');
    expect(sanitizeHttpUrl('http://[invalid')).toBe('#');
  });
});
