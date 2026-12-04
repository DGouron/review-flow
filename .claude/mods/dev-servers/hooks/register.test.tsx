import { describe, expect, mock, test } from 'claude-code/testing';
import type { On } from 'claude-code';
import type { Engine } from 'claude-code/testing';

import { LAUNCH_GIVE_UP_MS, PROBE_MS } from './server';

const ROOT = '/repo';
const HOME = '/home/dev';
const MARKETPLACE = `${ROOT}/.claude/mods/.claude-plugin/marketplace.json`;
const USER_CONFIG = `${HOME}/Library/Application Support/reviewflow/config.json`;

/** The engine resolves a path before the event: on Windows `/repo/x` reaches the fake as `C:\repo\x`. */
const posixPath = (path: string) => path.replace(/^[A-Za-z]:/, '').replaceAll('\\', '/');

const BAND = {
  plugin: 'dev-servers',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 120,
    scroll: { offset: 0, bodyRows: 9 },
    view: {},
  },
} as const;

const SURFACES = ['terminal', 'desktop'] as const;

type World = {
  answering: Set<string>;
  files: Map<string, string>;
  ran: string[][];
  toasts: string[];
  isLaunchFailing: boolean;
};

function sessionIn(on: On, { isReviewFlow = true } = {}): World {
  const world: World = {
    answering: new Set(),
    files: new Map(isReviewFlow ? [[MARKETPLACE, '{ "name": "reviewflow-mods" }']] : []),
    ran: [],
    toasts: [],
    isLaunchFailing: false,
  };
  on('session.root', () => ({ value: ROOT }));
  on('session.machine', () => ({
    value: { sysname: 'Darwin', release: '24.6.0', machine: 'arm64', packageManagers: ['yarn'], runtimes: ['node'] },
  }));
  on('session.start', ($, e) => ({ cwd: e.cwd }));
  on('fs.read', ($, e) => {
    const text = world.files.get(posixPath(e.path));
    if (text === undefined) throw new Error(`ENOENT: ${e.path}`);
    return { value: text };
  });
  on('fs.exists', ($, e) => ({ value: world.files.has(posixPath(e.path)) }));
  on('http.fetch', ($, e) => {
    const { port, pathname } = new URL(e.url);
    if (!world.answering.has(`${port}${pathname}`)) throw new Error('ECONNREFUSED');
    return { value: { status: 200, ok: true, headers: {}, text: '' } };
  });
  on('process.run', ($, e) => {
    world.ran.push([...e.argv]);
    if (e.argv.join(' ').includes('printf')) {
      return { value: { exitCode: 0, stdout: `\n\n${HOME}\n`, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } };
    }
    const exitCode = world.isLaunchFailing ? 1 : 0;
    return { value: { exitCode, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } };
  });
  on('ui.toast', ($, e) => {
    world.toasts.push(e.text);
    return { value: undefined };
  });
  on('ui.render', ($, e) => {
    const { Box } = $.ui.resolve(e);
    return <Box key="engine" />;
  });
  return world;
}

const serverAnswers = (world: World, port: number, { isDashboardServed = true } = {}) => {
  world.answering.add(`${port}/health`);
  if (isDashboardServed) world.answering.add(`${port}/dashboard/`);
};

const start = ($: Engine) => $.session.start({ cwd: ROOT, surface: 'terminal', isInteractive: true });

async function bandText($: Engine, surface: (typeof SURFACES)[number] = 'terminal'): Promise<string> {
  const ui = await $.ui.mount({ ...BAND, surface });
  const shown = (await ui.findAll({ type: 'Text' })).map((found) => found.text).join(' ');
  await ui.unmount();
  return shown;
}

async function press($: Engine, key: string) {
  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' });
  await ui.press({ key });
  await ui.unmount();
}

const launches = (world: World) => world.ran.filter((argv) => argv.join(' ').includes('yarn dev'));

describe('the dev server band', () => {
  test('says the server answers on the default port and serves the dashboard, on every surface', async ($, on) => {
    const clock = mock.clock(on);
    const world = sessionIn(on);
    serverAnswers(world, 3000);
    await start($);
    await clock.advance(PROBE_MS);

    for (const surface of SURFACES) {
      const shown = await bandText($, surface);
      expect(shown).toMatch(/reviewflow :3000/);
      expect(shown).toMatch(/● server/);
      expect(shown).toMatch(/● dashboard/);
    }
  });

  test('probes the port of the config the server reads, here the user config directory', async ($, on) => {
    const clock = mock.clock(on);
    const world = sessionIn(on);
    world.files.set(USER_CONFIG, JSON.stringify({ server: { port: 3847 } }));
    serverAnswers(world, 3847);
    await start($);
    await clock.advance(PROBE_MS);

    const shown = await bandText($);
    expect(shown).toMatch(/reviewflow :3847/);
    expect(shown).toMatch(/● server/);
  });

  test('prefers the config.json of the checkout over the user one, as the server does', async ($, on) => {
    mock.clock(on);
    const world = sessionIn(on);
    world.files.set(`${ROOT}/config.json`, JSON.stringify({ server: { port: 4100 } }));
    world.files.set(USER_CONFIG, JSON.stringify({ server: { port: 3847 } }));
    await start($);

    expect(await bandText($)).toMatch(/reviewflow :4100/);
  });

  test('offers the dashboard link once it is served', async ($, on) => {
    const clock = mock.clock(on);
    const world = sessionIn(on);
    serverAnswers(world, 3000);
    await start($);
    await clock.advance(PROBE_MS);

    const ui = await $.ui.mount({ ...BAND, surface: 'terminal' });
    const links = await ui.findAll({ type: 'Link' });
    await ui.unmount();

    expect(links.map((link) => link.props.href)).toEqual(['http://localhost:3000/dashboard/']);
  });

  test('says the dashboard is not served when only the server answers', async ($, on) => {
    const clock = mock.clock(on);
    const world = sessionIn(on);
    serverAnswers(world, 3000, { isDashboardServed: false });
    await start($);
    await clock.advance(PROBE_MS);

    expect(await bandText($)).toMatch(/○ dashboard/);
  });
});

describe('the start button', () => {
  test('runs yarn dev in the background, its output in .logs/reviewflow.log', async ($, on) => {
    mock.clock(on);
    const world = sessionIn(on);
    await start($);

    await press($, 'start-server');

    expect(launches(world)).toHaveLength(1);
    const [shell, flag, script, , root] = launches(world)[0] ?? [];
    expect([shell, flag, root]).toEqual(['sh', '-c', ROOT]);
    expect(script).toMatch(/nohup yarn dev > "\$1\/\.logs\/reviewflow\.log"/);
    expect(world.toasts).toEqual(['ReviewFlow server starting · log in .logs/reviewflow.log']);
    expect(await bandText($)).toMatch(/◌ server starting/);
  });

  test('marks the server up as soon as it answers', async ($, on) => {
    const clock = mock.clock(on);
    const world = sessionIn(on);
    await start($);
    await press($, 'start-server');

    serverAnswers(world, 3000);
    await clock.advance(PROBE_MS);

    expect(await bandText($)).toMatch(/● server/);
  });

  test('points at the log after three minutes without an answer', async ($, on) => {
    const clock = mock.clock(on);
    sessionIn(on);
    await start($);
    await press($, 'start-server');

    await clock.advance(LAUNCH_GIVE_UP_MS + PROBE_MS);

    expect(await bandText($)).toMatch(/○ server · see \.logs\/reviewflow\.log/);
  });

  test('says at once that a launch failed', async ($, on) => {
    mock.clock(on);
    const world = sessionIn(on);
    world.isLaunchFailing = true;
    await start($);

    await press($, 'start-server');

    expect(world.toasts).toEqual(['The ReviewFlow server could not be started']);
    expect(await bandText($)).toMatch(/○ server · see \.logs\/reviewflow\.log/);
  });

  test('is not offered while the server answers', async ($, on) => {
    const clock = mock.clock(on);
    const world = sessionIn(on);
    serverAnswers(world, 3000);
    await start($);
    await clock.advance(PROBE_MS);

    const ui = await $.ui.mount({ ...BAND, surface: 'terminal' });
    expect(await ui.find({ key: 'start-server' })).toBeUndefined();
    await ui.unmount();
  });
});

describe('where the band shows', () => {
  test('yields to a survey', async ($, on) => {
    mock.clock(on);
    sessionIn(on);
    await start($);

    const ui = await $.ui.mount({ ...BAND, props: { ...BAND.props, hasSurvey: true }, surface: 'terminal' });
    expect(await ui.find({ key: 'engine' })).toBeDefined();
    expect(await ui.find({ key: 'dev-servers' })).toBeUndefined();
    await ui.unmount();
  });

  test('stays out of any other project, and probes nothing there', async ($, on) => {
    const clock = mock.clock(on);
    const world = sessionIn(on, { isReviewFlow: false });
    await start($);
    await clock.advance(PROBE_MS);

    const ui = await $.ui.mount({ ...BAND, surface: 'terminal' });
    expect(await ui.find({ key: 'engine' })).toBeDefined();
    expect(await ui.find({ key: 'dev-servers' })).toBeUndefined();
    await ui.unmount();
    expect(world.ran).toEqual([]);
  });
});
