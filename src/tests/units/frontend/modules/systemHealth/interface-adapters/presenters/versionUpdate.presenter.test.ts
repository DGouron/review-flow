import { VersionUpdatePresenter } from '@/frontend/modules/systemHealth/interface-adapters/presenters/versionUpdate.presenter.js';
import { systemHealthTranslations } from '@/frontend/modules/systemHealth/systemHealth.translations.js';
import type { Language } from '@/frontend/shared/foundation/translator.js';
import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';

function presenter(language: Language = 'en') {
  return new VersionUpdatePresenter(new DictionaryTranslator(language, [systemHealthTranslations]));
}

const UP_TO_DATE = { current: '4.0.1', latest: '4.0.1', updateAvailable: false };
const OUTDATED = { current: '4.0.1', latest: '4.1.0', updateAvailable: true };

describe('VersionUpdatePresenter', () => {
  it('offers the update check, disabled while checking', () => {
    expect(presenter().present({ version: UP_TO_DATE, phase: 'idle' })).toEqual({
      id: 'version-check-btn',
      action: 'check-for-updates',
      label: 'Check updates',
      defaultLabel: 'Check updates',
      tooltip: 'Check for updates',
      disabled: false,
    });
    expect(presenter().present({ version: UP_TO_DATE, phase: 'checking' })).toMatchObject({
      label: 'Checking...',
      disabled: true,
    });
  });

  it('offers the update to the latest version, busy while updating and restarting', () => {
    expect(presenter().present({ version: OUTDATED, phase: 'idle' })).toEqual({
      id: 'version-update-btn',
      action: 'trigger-version-update',
      label: 'Update to v4.1.0',
      defaultLabel: 'Update to v4.1.0',
      tooltip: null,
      disabled: false,
    });
    expect(presenter().present({ version: OUTDATED, phase: 'updating' }).label).toBe('Updating...');
    expect(presenter('fr').present({ version: OUTDATED, phase: 'restarting' })).toMatchObject({
      label: 'Redémarrage du serveur...',
      disabled: true,
    });
  });

  it('words every refusal like the legacy', () => {
    const wording = presenter();

    expect(wording.refusal({ kind: 'reviews-in-progress', count: 2 })).toBe(
      '2 reviews in progress. Try again once the reviews are done.',
    );
    expect(wording.refusal({ kind: 'reviews-in-progress', count: 1 })).toBe(
      '1 review in progress. Try again once the reviews are done.',
    );
    expect(wording.refusal({ kind: 'fetch-failed', detail: 'timeout' })).toBe(
      'Fetching the latest changes failed : timeout',
    );
    expect(wording.refusal({ kind: 'missing-tool', tool: 'yarn' })).toBe('Command yarn not found');
    expect(
      wording.refusal({
        kind: 'install-not-applied',
        expectedVersion: '4.1.0',
        installedVersion: null,
      }),
    ).toBe(
      'npm did not install v4.1.0 (installed version: ?). The server keeps running on the current version.',
    );
    expect(wording.refusal({ kind: 'version-not-on-registry', version: '4.1.0' })).toContain(
      'v4.1.0',
    );
    expect(wording.refusal({ kind: 'wrong-branch' })).toBe(
      'Update is only possible from the master branch',
    );
    expect(wording.refusal({ kind: 'dirty-checkout' })).toContain('uncommitted');
    expect(wording.refusal({ kind: 'rebuild-failed' })).toContain('build failed');
    expect(wording.refusal({ kind: 'latest-version-unavailable' })).toContain('npm registry');
    expect(wording.refusal({ kind: 'unknown' })).toBe('Update failed');
  });

  it('presents the manual command and the messages', () => {
    expect(presenter('fr').presentManualUpdate('npm i -g reviewflow')).toEqual({
      instruction: 'Permission refusée. Exécutez cette commande manuellement :',
      command: 'npm i -g reviewflow',
      copyLabel: 'Copier la commande',
    });
    expect(presenter().message('commandCopied')).toBe('Command copied!');
  });
});
