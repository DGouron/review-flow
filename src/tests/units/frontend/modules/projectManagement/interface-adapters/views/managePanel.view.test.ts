import { managePanelView } from '@/frontend/modules/projectManagement/interface-adapters/views/managePanel.view.js';

const VIEW_MODEL = {
  open: 'false',
  pathPlaceholder: '/absolute/path/to/project',
  addLabel: 'Add',
  rows: [
    {
      name: 'api',
      localPath: '/repos/api',
      shortPath: 'repos/api',
      enabled: 'false',
      toggleClassName: 'manage-row-toggle is-off',
      toggleLabel: 'Toggle api',
      removeLabel: 'Remove api',
    },
  ],
};

describe('managePanelView', () => {
  it('renders one row per repository, its path as title and its two actions', () => {
    const markup = managePanelView(VIEW_MODEL).toString();

    expect(markup).toContain(
      '<div class="manage-row" data-local-path="/repos/api" data-enabled="false">',
    );
    expect(markup).toContain('<span class="manage-row-path" title="/repos/api">repos/api</span>');
    expect(markup).toContain(
      'class="manage-row-toggle is-off" data-action="toggle" data-local-path="/repos/api" data-enabled="false" aria-label="Toggle api"',
    );
    expect(markup).toContain(
      'class="manage-row-delete" data-action="delete" data-local-path="/repos/api" aria-label="Remove api">×</button>',
    );
  });

  it('renders the add form and the hidden error line', () => {
    const markup = managePanelView(VIEW_MODEL).toString();

    expect(markup).toContain('<div class="manage-panel-inner" data-open="false">');
    expect(markup).toContain('<form class="add-form" data-action="add-repository">');
    expect(markup).toContain('placeholder="/absolute/path/to/project"');
    expect(markup).toContain('<button type="submit" class="add-form-submit">Add</button>');
    expect(markup).toContain('<p class="add-form-error" data-role="error-message" hidden></p>');
  });
});
