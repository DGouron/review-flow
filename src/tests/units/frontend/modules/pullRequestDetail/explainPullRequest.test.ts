import { describe, expect, it } from 'vitest';

import type { BriefOutcome } from '@/frontend/modules/pullRequestDetail/entities/pullRequestBrief.js';
import type {
  BriefRequest,
  PullRequestBriefGateway,
} from '@/frontend/modules/pullRequestDetail/entities/pullRequestDetail.gateway.js';
import type { SidePanelState } from '@/frontend/modules/pullRequestDetail/entities/sidePanelState.js';
import {
  briefOf,
  followDetailRequest,
  INITIAL_SIDE_PANEL,
  withBrief,
} from '@/frontend/modules/pullRequestDetail/entities/sidePanelState.js';
import { ExplainPullRequestUseCase } from '@/frontend/modules/pullRequestDetail/usecases/explainPullRequest.usecase.js';
import { PullRequestRowBuilder } from '@/tests/builders/frontend/pullRequestRow.builder.js';
import { RecordingSessionActivity } from '@/tests/stubs/frontend/shellPorts.stub.js';

const READY: BriefOutcome = {
  status: 'ready',
  brief: {
    what: 'Adds a login endpoint.',
    problem: 'Users could not sign in.',
    risks: ['Session fixation'],
    toCheck: [],
    size: { additions: 1, deletions: 0, changedFiles: 1 },
    areas: [],
  },
};

class InMemorySidePanelStore {
  readonly history: SidePanelState[] = [];

  constructor(private state: SidePanelState) {}

  current(): SidePanelState {
    return this.state;
  }

  set(state: SidePanelState): void {
    this.state = state;
    this.history.push(state);
  }
}

class StubActiveProject {
  constructor(public currentPath: string | null) {}

  path(): string | null {
    return this.currentPath;
  }

  config() {
    return null;
  }
}

/** Answers every brief request; `whileAnswering` runs before the answer comes back. */
class StubBriefGateway implements PullRequestBriefGateway {
  readonly requests: BriefRequest[] = [];
  whileAnswering: () => void = () => {};

  constructor(private readonly outcome: BriefOutcome) {}

  async requestBrief(request: BriefRequest): Promise<BriefOutcome> {
    this.requests.push(request);
    this.whileAnswering();
    return this.outcome;
  }
}

function selected(projectPath: string | null = '/repos/api'): SidePanelState {
  return followDetailRequest(INITIAL_SIDE_PANEL, {
    reason: 'refresh',
    projectPath,
    row: new PullRequestRowBuilder().build(),
    pageRowIds: [],
    trackedMergeRequest: null,
  });
}

function explainer(state: SidePanelState, project = new StubActiveProject('/repos/api')) {
  const store = new InMemorySidePanelStore(state);
  const gateway = new StubBriefGateway(READY);
  const activity = new RecordingSessionActivity();
  const useCase = new ExplainPullRequestUseCase(gateway, store, project, activity);
  return { store, gateway, activity, project, useCase };
}

describe('explaining the selected pull request', () => {
  it('opens the PR tab, shows the brief loading, then the brief, counted as a useful action', async () => {
    const { store, gateway, activity, useCase } = explainer(selected());

    await useCase.execute({ refresh: false });

    expect(gateway.requests).toEqual([{ projectPath: '/repos/api', mrNumber: 42, refresh: false }]);
    expect(store.history.map((state) => briefOf(state, 'gitlab-acme/api-42').status)).toEqual([
      'idle',
      'loading',
      'ready',
    ]);
    expect(store.current()).toMatchObject({ isOpen: true, tab: 'pr' });
    expect(activity.actions).toEqual(['other']);
  });

  it('does nothing without a selected pull request or before a project is loaded', async () => {
    const withoutSelection = explainer(INITIAL_SIDE_PANEL);
    const withoutProject = explainer(selected(null));

    await withoutSelection.useCase.execute({ refresh: false });
    await withoutProject.useCase.execute({ refresh: false });

    expect(withoutSelection.store.history).toEqual([]);
    expect(withoutProject.store.history).toEqual([]);
    expect(withoutProject.gateway.requests).toEqual([]);
  });

  it('opens the PR tab without asking again for a ready or loading brief', async () => {
    const ready = explainer(withBrief(selected(), 'gitlab-acme/api-42', READY));
    const loading = explainer(withBrief(selected(), 'gitlab-acme/api-42', { status: 'loading' }));

    await ready.useCase.execute({ refresh: false });
    await loading.useCase.execute({ refresh: false });

    expect(ready.gateway.requests).toEqual([]);
    expect(loading.gateway.requests).toEqual([]);
    expect(ready.store.current()).toMatchObject({ isOpen: true, tab: 'pr' });
    expect(ready.activity.actions).toEqual([]);
  });

  it('asks again for a ready brief when regenerating', async () => {
    const { gateway, useCase } = explainer(withBrief(selected(), 'gitlab-acme/api-42', READY));

    await useCase.execute({ refresh: true });

    expect(gateway.requests).toEqual([{ projectPath: '/repos/api', mrNumber: 42, refresh: true }]);
  });

  it('drops a brief answered after another project was chosen', async () => {
    const { store, gateway, project, useCase } = explainer(selected());
    gateway.whileAnswering = () => (project.currentPath = '/repos/web');

    await useCase.execute({ refresh: false });

    expect(briefOf(store.current(), 'gitlab-acme/api-42')).toEqual({ status: 'loading' });
  });
});
