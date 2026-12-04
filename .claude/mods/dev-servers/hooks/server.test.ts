import { describe, expect, test } from 'claude-code/testing';

import { configCandidates, environmentOf, LAUNCH_GIVE_UP_MS, nextState, portOf } from './server';

const PLACES = { root: '/repo', configPath: '', xdgConfigHome: '', home: '/home/dev', sysname: 'Linux' };

describe('configCandidates', () => {
  test('reads the checkout config first, then the user config directory', () => {
    expect(configCandidates(PLACES)).toEqual({
      forced: null,
      paths: ['/repo/config.json', '/home/dev/.config/reviewflow/config.json'],
    });
  });

  test('finds the user config directory where macOS keeps it', () => {
    expect(configCandidates({ ...PLACES, sysname: 'Darwin' }).paths[1]).toBe(
      '/home/dev/Library/Application Support/reviewflow/config.json',
    );
  });

  test('follows XDG_CONFIG_HOME and CONFIG_PATH as the server does', () => {
    const candidates = configCandidates({ ...PLACES, xdgConfigHome: '/xdg', configPath: '/etc/rf.json' });
    expect(candidates.forced).toBe('/etc/rf.json');
    expect(candidates.paths[1]).toBe('/xdg/reviewflow/config.json');
  });
});

describe('portOf', () => {
  test('reads server.port', () => {
    expect(portOf('{ "server": { "port": 3847 } }')).toBe(3847);
  });

  test('falls back on 3000 without a config, or with one it cannot read', () => {
    expect(portOf(undefined)).toBe(3000);
    expect(portOf('{ not json')).toBe(3000);
    expect(portOf('{ "server": { "port": "3847" } }')).toBe(3000);
  });
});

describe('environmentOf', () => {
  test('reads CONFIG_PATH, XDG_CONFIG_HOME and HOME, one per line', () => {
    expect(environmentOf('\n/xdg\n/home/dev\n')).toEqual({
      configPath: '',
      xdgConfigHome: '/xdg',
      home: '/home/dev',
    });
  });
});

describe('nextState', () => {
  const UP = { isAnswering: true, isDashboardServed: true };
  const DOWN = { isAnswering: false, isDashboardServed: false };

  test('keeps a launch waiting until it gives up', () => {
    const starting = { kind: 'starting' as const, since: 0 };
    expect(nextState(starting, DOWN, LAUNCH_GIVE_UP_MS - 1)).toEqual(starting);
    expect(nextState(starting, DOWN, LAUNCH_GIVE_UP_MS)).toEqual({ kind: 'down', hasFailedLaunch: true });
  });

  test('forgets a failed launch once the server answers', () => {
    expect(nextState({ kind: 'down', hasFailedLaunch: true }, UP, 0)).toEqual({
      kind: 'up',
      isDashboardServed: true,
    });
  });
});
