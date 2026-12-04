import { ReaderPreferencesStorageGateway } from '@/frontend/modules/stats/interface-adapters/gateways/readerPreferences.storage.gateway.js';
import { WebStorage } from '@/frontend/shared/foundation/webStorage.js';
import { MemoryStorageArea } from '@/tests/stubs/frontend/memoryStorageArea.stub.js';

function gatewayOver(area: MemoryStorageArea): ReaderPreferencesStorageGateway {
  return new ReaderPreferencesStorageGateway(new WebStorage(area));
}

describe('ReaderPreferencesStorageGateway', () => {
  it('reads and writes the language under the dashboard key', () => {
    const area = new MemoryStorageArea();
    const gateway = gatewayOver(area);

    gateway.writeLanguage('fr');

    expect(area.getItem('review-flow-language')).toBe('fr');
    expect(gateway.readLanguage()).toBe('fr');
  });

  it('ignores an unknown stored language', () => {
    const area = new MemoryStorageArea();
    area.setItem('review-flow-language', 'de');

    expect(gatewayOver(area).readLanguage()).toBeNull();
  });

  it('reads the text size, normal when unknown or missing', () => {
    const area = new MemoryStorageArea();
    expect(gatewayOver(area).readTextSize()).toBe('normal');

    area.setItem('review-flow-text-size', 'large');
    expect(gatewayOver(area).readTextSize()).toBe('large');

    area.setItem('review-flow-text-size', 'giant');
    expect(gatewayOver(area).readTextSize()).toBe('normal');
  });
});
