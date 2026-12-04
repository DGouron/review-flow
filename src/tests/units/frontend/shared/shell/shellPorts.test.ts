import { DictionaryTranslator } from '@/frontend/shared/foundation/translator.js';
import { LanguageSwitch } from '@/frontend/shared/shell/languageSwitch.js';
import { parseShellView } from '@/frontend/shared/shell/navigation.js';
import { IntentChannel, ObservableValue } from '@/frontend/shared/shell/observableValue.js';
import {
  loadedProjectConfig,
  selectedProjectPath,
} from '@/frontend/shared/shell/projectSelection.js';
import { keyOf, targetMatchesWithin } from '@/frontend/shared/shell/shellElement.js';
import { ShellPopovers } from '@/frontend/shared/shell/shellPopovers.js';
import { placeholderViewSlot } from '@/frontend/shared/shell/viewSlot.js';
import { ProjectConfigBuilder } from '@/tests/builders/frontend/projectConfig.builder.js';
import { FakeKeyboardEvent, nodeWithin } from '@/tests/stubs/frontend/fakeShellElement.stub.js';

describe('ObservableValue and IntentChannel', () => {
  it('notifies every set until unsubscribed', () => {
    const value = new ObservableValue(1);
    const seen: number[] = [];
    const unsubscribe = value.subscribe((current) => seen.push(current));

    value.set(2);
    value.set(2);
    unsubscribe();
    value.set(3);

    expect(seen).toEqual([2, 2]);
    expect(value.current()).toBe(3);
  });

  it('relays each request to the subscribed views', () => {
    const channel = new IntentChannel<{ jobId: string }>();
    const requests: string[] = [];
    const unsubscribe = channel.subscribe((request) => requests.push(request.jobId));

    channel.request({ jobId: 'job-1' });
    unsubscribe();
    channel.request({ jobId: 'job-2' });

    expect(requests).toEqual(['job-1']);
  });
});

describe('ShellPopovers', () => {
  it('keeps the legacy exclusivity between the header popovers', () => {
    const popovers = new ShellPopovers();

    popovers.toggle('capacity');
    popovers.toggle('health');
    const healthKeepsCapacity = popovers.current();
    popovers.toggle('projects');
    const projectsClosesHealth = popovers.current();
    popovers.toggle('capacity');

    expect(healthKeepsCapacity).toEqual({ health: true, projects: false, capacity: true });
    expect(projectsClosesHealth).toEqual({ health: false, projects: true, capacity: true });
    expect(popovers.current()).toEqual({ health: false, projects: false, capacity: false });
    expect(popovers.anyOpen()).toBe(false);
  });
});

describe('LanguageSwitch', () => {
  it('switches the translator before telling the views', () => {
    const translator = new DictionaryTranslator('en', [
      { en: { 'probe.key': 'Hello' }, fr: { 'probe.key': 'Bonjour' } },
    ]);
    const languageSwitch = new LanguageSwitch(translator);
    const rendered: string[] = [];
    languageSwitch.subscribe(() => rendered.push(translator.translate('probe.key')));

    languageSwitch.change('fr');

    expect(rendered).toEqual(['Bonjour']);
    expect(languageSwitch.current()).toBe('fr');
  });
});

describe('shell helpers', () => {
  it('reads the selected path and the loaded config', () => {
    const config = new ProjectConfigBuilder().build();

    expect(selectedProjectPath({ kind: 'overview' })).toBeNull();
    expect(selectedProjectPath({ kind: 'project', path: '/repos/api', status: 'loading' })).toBe(
      '/repos/api',
    );
    expect(
      loadedProjectConfig({ kind: 'project', path: '/repos/api', status: 'failed' }),
    ).toBeNull();
    expect(
      loadedProjectConfig({
        kind: 'project',
        path: '/repos/api',
        status: 'loaded',
        origin: 'opened',
        config,
      }),
    ).toBe(config);
  });

  it('tells whether an event target sits inside a selector, or is no element', () => {
    expect(targetMatchesWithin(nodeWithin(['.health']), '.health')).toBe(true);
    expect(targetMatchesWithin(nodeWithin([]), '.health')).toBe(false);
    expect(targetMatchesWithin('text', '.health')).toBeNull();
    expect(targetMatchesWithin({}, '.health')).toBeNull();
  });

  it('reads the key of keyboard events only', () => {
    expect(keyOf(new FakeKeyboardEvent('keydown', 'Escape'))).toBe('Escape');
    expect(keyOf({ type: 'click', target: null, preventDefault: () => {} })).toBeNull();
  });

  it('parses the view names, and a placeholder slot brings no translation', () => {
    expect(parseShellView('monitoring')).toBe('monitoring');
    expect(parseShellView('settings')).toBeNull();
    expect(placeholderViewSlot().translations).toEqual([]);
  });
});
