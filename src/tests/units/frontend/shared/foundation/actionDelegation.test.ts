import { delegateActions } from '@/frontend/shared/foundation/actionDelegation.js';
import type { ActionElement } from '@/frontend/shared/foundation/domSeam.js';
import {
  FakeViewRoot,
  nodeInsideAction,
  nodeOutsideAnyAction,
} from '@/tests/stubs/frontend/fakeViewRoot.stub.js';

describe('delegateActions', () => {
  it('runs the handler of the action carried by the closest data-action element', () => {
    const root = new FakeViewRoot();
    const received: ActionElement[] = [];
    delegateActions(root, 'click', { refresh: (element) => received.push(element) });

    root.dispatch('click', nodeInsideAction({ action: 'refresh', projectPath: '/repo' }));

    expect(received).toEqual([{ dataset: { action: 'refresh', projectPath: '/repo' } }]);
  });

  it('ignores actions without handler', () => {
    const root = new FakeViewRoot();
    let calls = 0;
    delegateActions(root, 'click', { refresh: () => (calls += 1) });

    root.clickAction('unknown');

    expect(calls).toBe(0);
  });

  it('ignores events outside any data-action element and targets that are not elements', () => {
    const root = new FakeViewRoot();
    let calls = 0;
    delegateActions(root, 'click', { refresh: () => (calls += 1) });

    root.dispatch('click', nodeOutsideAnyAction());
    root.dispatch('click', null);
    root.dispatch('click', { closest: () => ({ notADataset: true }) });

    expect(calls).toBe(0);
  });

  it('listens only to the requested event type', () => {
    const root = new FakeViewRoot();
    let calls = 0;
    delegateActions(root, 'change', { pick: () => (calls += 1) });

    root.clickAction('pick');
    root.dispatch('change', nodeInsideAction({ action: 'pick' }));

    expect(calls).toBe(1);
  });

  it('passes the event so the handler can prevent the default behavior', () => {
    const root = new FakeViewRoot();
    delegateActions(root, 'click', { follow: (_element, event) => event.preventDefault() });

    expect(root.clickAction('follow').defaultPrevented).toBe(true);
  });

  it('stops listening once unbound', () => {
    const root = new FakeViewRoot();
    const unbind = delegateActions(root, 'click', { refresh: () => undefined });

    unbind();

    expect(root.listenerCount('click')).toBe(0);
  });
});
