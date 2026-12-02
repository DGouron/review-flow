import {
  buildDormantCloseRequest,
  projectNameOf,
} from '@/frontend/modules/reviewQueue/entities/dormantClose.js';
import {
  projectAliasesOf,
  projectSlugOf,
} from '@/frontend/modules/reviewQueue/entities/projectAliases.js';
import {
  adjacentRowId,
  resolveQueueShortcut,
} from '@/frontend/modules/reviewQueue/entities/queueKeyboard.js';
import { collectQueueRows } from '@/frontend/modules/reviewQueue/entities/queueRows.js';
import { QueueSession } from '@/frontend/modules/reviewQueue/entities/queueSession.js';
import { EMPTY_TRACKING } from '@/frontend/modules/reviewQueue/entities/queueSources.js';
import { TrackedProject } from '@/frontend/modules/reviewQueue/entities/trackedProject.js';
import { ProjectConfigBuilder } from '@/tests/builders/frontend/projectConfig.builder.js';
import { TrackedMergeRequestBuilder } from '@/tests/builders/frontend/trackedMergeRequest.builder.js';

const press = (
  key: string,
  changes: { withModifier?: boolean; inEditableField?: boolean } = {},
) => ({
  key,
  withModifier: false,
  inEditableField: false,
  ...changes,
});

const context = {
  isQueueShown: true,
  modalOpen: false,
  pageRowIds: ['a', 'b', 'c'],
  selectableRowIds: ['a', 'b'],
  cursorId: 'b',
};

describe('queue session', () => {
  it('goes back to page 1 and drops the cursor when the lane, author, search or density change', () => {
    const session = new QueueSession('compact');
    session.settle(3, ['x']);

    session.showLane('fix');
    expect(session.filters()).toMatchObject({ activeLane: 'fix', page: 1 });
    expect(session.cursorId()).toBeNull();
    session.settle(2, ['y']);
    session.filterAuthor('bob');
    session.search('rate');
    expect(session.toggleDensity()).toBe('comfortable');
    expect(session.filters()).toMatchObject({ authorFilter: 'bob', searchQuery: 'rate', page: 1 });
  });

  it('keeps the cursor on a visible row, the first one by default', () => {
    const session = new QueueSession('compact');

    session.settle(1, ['a', 'b']);
    expect(session.cursorId()).toBe('a');
    session.moveCursor('b');
    session.settle(1, ['a', 'b']);
    expect(session.cursorId()).toBe('b');
    session.settle(1, []);
    expect(session.cursorId()).toBeNull();
  });

  it('checks rows, counts them in the lane and forgets them on a new project', () => {
    const session = new QueueSession('compact');
    session.toggleChecked('a');
    session.setChecked(['b', 'c'], true);
    session.toggleChecked('c');
    session.select('a');

    expect(session.checkedAmong(['b', 'a', 'z'])).toEqual(['a', 'b']);
    session.startProject();
    expect(session.checkedIds()).toEqual([]);
    expect(session.selectedId()).toBeNull();
  });

  it('applies a focus request on top of the current filters, back to page 1', () => {
    const session = new QueueSession('compact');
    session.showLane('dormant');
    session.search('billing');
    session.settle(3, ['x']);
    session.select('a');

    session.focus({ author: 'carol', lane: null, slaBreachOnly: true, search: null });

    expect(session.filters()).toMatchObject({
      activeLane: 'dormant',
      authorFilter: 'carol',
      slaBreachOnly: true,
      searchQuery: 'billing',
      page: 1,
    });
    expect(session.selectedId()).toBe('a');
  });

  it('fills the search from a scope focus', () => {
    const session = new QueueSession('compact');
    session.settle(2, ['x']);

    session.focus({ author: null, lane: null, slaBreachOnly: false, search: 'checkout' });

    expect(session.filters()).toMatchObject({ searchQuery: 'checkout', page: 1 });
  });

  it('shows a member queue: author and lane, selection cleared, page kept', () => {
    const session = new QueueSession('compact');
    session.settle(2, ['x']);
    session.select('a');

    session.focus({ author: 'bob', lane: 'fix', slaBreachOnly: false, search: null });

    expect(session.filters()).toMatchObject({ activeLane: 'fix', authorFilter: 'bob', page: 2 });
    expect(session.selectedId()).toBeNull();
  });

  it('pages within bounds, sorts, toggles the breach filter and arms a nudge', () => {
    const session = new QueueSession('comfortable');
    session.nextPage(2);
    session.nextPage(2);
    expect(session.filters().page).toBe(2);
    session.previousPage();
    session.previousPage();
    expect(session.filters().page).toBe(1);
    session.sort('oldest');
    session.toggleBreachOnly();
    session.armNudge('all');
    expect(session.filters()).toMatchObject({ sortBy: 'oldest', slaBreachOnly: true });
    expect(session.armedNudge()).toBe('all');
    session.showLane('approve');
    expect(session.armedNudge()).toBeNull();
    session.select('a');
    session.deselect('a');
    session.leaveProject();
    expect(session.selectedId()).toBeNull();
  });
});

describe('queue keyboard', () => {
  it('moves the cursor with j and k, clamped to the page', () => {
    expect(resolveQueueShortcut(press('j'), context)).toEqual({ type: 'move-cursor', rowId: 'c' });
    expect(resolveQueueShortcut(press('k'), { ...context, cursorId: 'a' })).toEqual({
      type: 'move-cursor',
      rowId: 'a',
    });
    expect(resolveQueueShortcut(press('j'), { ...context, pageRowIds: [] })).toBeNull();
    expect(adjacentRowId(['a', 'b'], 'gone', 1)).toBe('a');
  });

  it('checks a selectable cursor row, opens its details and focuses the search', () => {
    expect(resolveQueueShortcut(press('x'), context)).toEqual({ type: 'toggle-check', rowId: 'b' });
    expect(resolveQueueShortcut(press('x'), { ...context, cursorId: 'c' })).toBeNull();
    expect(resolveQueueShortcut(press('Enter'), context)).toEqual({
      type: 'open-details',
      rowId: 'b',
    });
    expect(resolveQueueShortcut(press('Enter'), { ...context, cursorId: null })).toBeNull();
    expect(resolveQueueShortcut(press('/'), context)).toEqual({ type: 'focus-search' });
    expect(resolveQueueShortcut(press('q'), context)).toBeNull();
  });

  it('leaves the field on Escape anywhere, and ignores the other keys outside the queue', () => {
    expect(resolveQueueShortcut(press('Escape', { inEditableField: true }), context)).toEqual({
      type: 'leave-field',
    });
    expect(resolveQueueShortcut(press('j', { inEditableField: true }), context)).toBeNull();
    expect(resolveQueueShortcut(press('j', { withModifier: true }), context)).toBeNull();
    expect(resolveQueueShortcut(press('j'), { ...context, modalOpen: true })).toBeNull();
    expect(resolveQueueShortcut(press('j'), { ...context, isQueueShown: false })).toBeNull();
  });
});

describe('project aliases', () => {
  it('reads the namespace and project of https and ssh remotes', () => {
    expect(projectSlugOf('https://github.com/acme/api.git')).toBe('acme/api');
    expect(projectSlugOf('git@gitlab.example.com:acme/group/api.git')).toBe('acme/group/api');
    expect(projectSlugOf('')).toBeNull();
    expect(projectSlugOf('not a remote')).toBeNull();
  });

  it('adds the project of every tracked merge request', () => {
    const tracked = [
      new TrackedMergeRequestBuilder().inProject('acme/legacy-api').build(),
      new TrackedMergeRequestBuilder().inProject(null).build(),
    ];

    expect(projectAliasesOf('https://github.com/acme/api', tracked)).toEqual([
      'acme/api',
      'acme/legacy-api',
    ]);
    expect(projectAliasesOf(null, [])).toEqual([]);
  });
});

describe('dormant close request', () => {
  const rows = collectQueueRows({
    tracking: {
      ...EMPTY_TRACKING,
      pendingApproval: [
        new TrackedMergeRequestBuilder().withMergeRequest(1).byAuthor('bob').build(),
        new TrackedMergeRequestBuilder().withMergeRequest(2).byAuthor('carol').build(),
      ],
    },
    pendingReviews: [],
    sizeBlocks: [],
    activeJobs: [],
    projectPath: '/repos/api',
    projectAliases: [],
    nowMilliseconds: Date.parse('2026-12-02T10:00:00.000Z'),
  });

  it('names the single author, else nobody, and the repository of the first row', () => {
    const single = buildDormantCloseRequest(rows, ['gitlab-acme/api-1'], null, () => 'acme/api');
    const several = buildDormantCloseRequest(
      rows,
      ['gitlab-acme/api-1', 'gitlab-acme/api-2'],
      null,
      () => 'api',
    );

    expect(single).toEqual({
      author: 'bob',
      count: 1,
      repository: 'acme/api',
      platform: 'gitlab',
      mrIds: ['gitlab-acme/api-1'],
    });
    expect(several?.author).toBeNull();
    expect(buildDormantCloseRequest(rows, ['unknown'], null, () => 'api')).toBeNull();
  });

  it('falls back on the last path segment without a repository name', () => {
    expect(projectNameOf('/repos/api', null)).toBe('api');
    expect(projectNameOf('/repos/api', 'API')).toBe('API');
  });
});

describe('tracked project', () => {
  it('keeps the loaded project while another one loads or fails, and clears it on the overview', () => {
    const project = new TrackedProject();
    const config = new ProjectConfigBuilder().onGitlab().build();

    expect(project.follow({ kind: 'project', path: '/a', status: 'loading' })).toBe('chosen');
    expect(
      project.follow({ kind: 'project', path: '/a', status: 'loaded', origin: 'opened', config }),
    ).toBe('opened');
    expect(project.follow({ kind: 'project', path: '/b', status: 'failed' })).toBe('unchanged');
    expect(project.path()).toBe('/a');
    expect(project.platform()).toBe('gitlab');
    expect(
      project.follow({
        kind: 'project',
        path: '/a',
        status: 'loaded',
        origin: 'saved',
        config: { ...config, qualityThreshold: 'A' },
      }),
    ).toBe('saved');
    expect(project.targetGrade()).toBe('A');
    expect(project.follow({ kind: 'overview' })).toBe('overview');
    expect(project.path()).toBeNull();
    expect(project.isOverview()).toBe(true);
  });
});
