import { SetupCompletionStorageGateway } from '@/frontend/modules/setupWizard/interface-adapters/gateways/setupCompletion.storage.gateway.js';
import {
  FakeStorageChanges,
  MemoryBrowserStorage,
} from '@/tests/stubs/frontend/fakeBrowserStorage.stub.js';

describe('SetupCompletionStorageGateway', () => {
  it('writes the completion time under the legacy key', () => {
    const storage = new MemoryBrowserStorage();
    const gateway = new SetupCompletionStorageGateway(storage, new FakeStorageChanges());

    gateway.announceCompletion(1764669600000);

    expect(storage.read('reviewflow.setup.completed')).toBe('1764669600000');
  });

  it('listens to the completion written by another tab until unsubscribed', () => {
    const changes = new FakeStorageChanges();
    const gateway = new SetupCompletionStorageGateway(new MemoryBrowserStorage(), changes);
    let notifications = 0;

    const unsubscribe = gateway.onCompletedInAnotherTab(() => {
      notifications += 1;
    });
    changes.changeFromAnotherTab('review-flow-language');
    changes.changeFromAnotherTab('reviewflow.setup.completed');
    unsubscribe();
    changes.changeFromAnotherTab('reviewflow.setup.completed');

    expect(notifications).toBe(1);
  });
});
