import {
  headerLabelView,
  projectOptionsView,
} from '@/frontend/modules/stats/interface-adapters/views/statsHeader.view.js';

describe('projectOptionsView', () => {
  it('renders one option per project, the current one selected', () => {
    const html = projectOptionsView([
      { value: '/repo/a', label: 'alpha', selected: false },
      { value: '/repo/b', label: 'beta', selected: true },
    ]).toString();

    expect(html).toBe(
      '<option value="/repo/a">alpha</option><option value="/repo/b" selected>beta</option>',
    );
  });

  it('escapes project names and paths', () => {
    expect(
      projectOptionsView([{ value: '/repo/"x"', label: '<b>', selected: false }]).toString(),
    ).toBe('<option value="/repo/&quot;x&quot;">&lt;b&gt;</option>');
  });

  it('renders nothing without project', () => {
    expect(projectOptionsView([]).toString()).toBe('');
  });
});

describe('headerLabelView', () => {
  it('renders a label as escaped text', () => {
    expect(headerLabelView('Back & forth').toString()).toBe('Back &amp; forth');
  });
});
