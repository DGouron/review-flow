import { describe, expect, it } from 'vitest';

import { preventiveActionModalView } from '@/frontend/modules/teamIntelligence/interface-adapters/views/preventiveActionModal.view.js';

describe('preventiveActionModalView', () => {
  it('renders the escaped snippet with its copy, apply and close actions', () => {
    const html = preventiveActionModalView({
      kind: 'snippet',
      ariaLabel: 'Preventive action preview',
      title: 'Security & input validation gaps',
      closeLabel: 'Close',
      targetLabel: 'Target file: .claude/rules/a.md',
      snippet: '# <script>alert(1)</script>',
      patternId: 'security',
      targetPath: '.claude/rules/a.md',
      copyLabel: 'Copy',
      applyLabel: 'Apply to repository',
    }).toString();

    expect(html).toContain(
      '<div class="pattern-modal-content" role="dialog" aria-modal="true" aria-label="Preventive action preview">',
    );
    expect(html).toContain('<h3>Security &amp; input validation gaps</h3>');
    expect(html).toContain(
      '<button type="button" class="btn btn-ghost" data-action="close-pattern-modal" aria-label="Close">×</button>',
    );
    expect(html).toContain(
      '<p class="pattern-modal-target mono">Target file: .claude/rules/a.md</p>',
    );
    expect(html).toContain(
      '<pre class="pattern-modal-snippet"><code># &lt;script&gt;alert(1)&lt;/script&gt;</code></pre>',
    );
    expect(html).toContain(
      'data-action="copy-pattern-snippet" data-pattern-id="security">Copy</button>',
    );
    expect(html).toContain(
      'data-action="confirm-apply-pattern" data-pattern-id="security" data-target-path=".claude/rules/a.md">Apply to repository</button>',
    );
    expect(html).not.toContain('<script>');
  });

  it('renders nothing for an action without preview', () => {
    expect(preventiveActionModalView({ kind: 'none' }).toString()).toBe('');
  });
});
