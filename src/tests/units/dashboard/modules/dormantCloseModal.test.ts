import { afterEach, describe, expect, it } from 'vitest';

import {
  buildDormantCloseModalModel,
  defaultPoliteCloseComment,
  renderDormantCloseModalHtml,
  validateCloseComment,
} from '@/dashboard/modules/dormantCloseModal.js';
import { setLanguage, t } from '@/dashboard/modules/i18n.js';

describe('dormantCloseModal', () => {
  afterEach(() => setLanguage('en'));

  it('builds French and English pre-filled polite closing comments mentioning inactivity, intact Git branch, and reopenability', () => {
    const french = defaultPoliteCloseComment('fr');
    expect(french.toLowerCase()).toContain('inactivité');
    expect(french.toLowerCase()).toContain('branche');
    expect(french.toLowerCase()).toContain('rouverte');

    const english = defaultPoliteCloseComment('en');
    expect(english.toLowerCase()).toContain('inactivity');
    expect(english.toLowerCase()).toContain('branch');
    expect(english.toLowerCase()).toContain('reopen');
  });

  it('builds a viewmodel with author, count, repository, platform label, mrIds, and language-matched default comment', () => {
    const model = buildDormantCloseModalModel({
      author: 'thomas',
      count: 12,
      repository: 'acme/app',
      platform: 'gitlab',
      mrIds: ['gitlab-acme/app-1', 'gitlab-acme/app-2'],
      language: 'fr',
    });

    expect(model).toMatchObject({
      author: 'thomas',
      count: 12,
      repository: 'acme/app',
      platformLabel: 'GitLab',
      mrIds: ['gitlab-acme/app-1', 'gitlab-acme/app-2'],
    });
    expect(model.defaultComment).toBe(defaultPoliteCloseComment('fr'));
  });

  it('renders confirmation form HTML with author, count, repository, editable textarea, and escapes unsafe HTML', () => {
    setLanguage('fr');
    const model = buildDormantCloseModalModel({
      author: '<thomas>',
      count: 3,
      repository: 'acme/<app>',
      platform: 'github',
      mrIds: ['id-1', 'id-2', 'id-3'],
      language: 'fr',
    });

    const html = renderDormantCloseModalHtml(model, t);

    expect(html).toContain('class="dormant-close-modal__form"');
    expect(html).toContain('&lt;thomas&gt;');
    expect(html).toContain('acme/&lt;app&gt;');
    expect(html).toContain('3');
    expect(html).toContain('GitHub');
    expect(html).toContain('<textarea name="comment"');
    expect(html).toContain(defaultPoliteCloseComment('fr'));
    expect(html).toContain('dormant-close-modal__cancel');
    expect(html).toContain('dormant-close-modal__submit');
    expect(html).not.toContain('<thomas>');
  });

  it('validates close comment is non-empty', () => {
    expect(validateCloseComment('   ').ok).toBe(false);
    expect(validateCloseComment('Closing inactive PR.').ok).toBe(true);
  });
});
