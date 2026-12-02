import { atom, read, update } from 'claude-code';
import type { EngineInterface, Register, Timer } from 'claude-code';

import type { ServerState } from '../types';
import {
  configCandidates,
  dashboardUrl,
  DEFAULT_PORT,
  ENVIRONMENT_ARGV,
  environmentOf,
  healthUrl,
  launchArgv,
  LOG_PATH,
  nextState,
  portOf,
  PROBE_MS,
} from './server';

const isActive = atom({ plugin: 'dev-servers', key: 'isActive' } as const, false);
const port = atom({ plugin: 'dev-servers', key: 'port' } as const, DEFAULT_PORT);
const server = atom({ plugin: 'dev-servers', key: 'server' } as const, null);

let prober: Timer | undefined;
let isProbing = false;

/** The checkout that ships these mods: they are installed per user, and show nothing elsewhere. */
async function isReviewFlowCheckout($: EngineInterface) {
  const path = `${await $.session.root()}/.claude/mods/.claude-plugin/marketplace.json`;
  const marketplace = await $.fs.read(path).catch(() => undefined);
  return marketplace?.includes('"reviewflow-mods"') === true;
}

async function readConfiguredPort($: EngineInterface): Promise<number> {
  const [root, machine, environment] = await Promise.all([
    $.session.root(),
    $.session.machine().catch(() => ({ sysname: '' })),
    $.process.run(ENVIRONMENT_ARGV).catch(() => ({ stdout: '' })),
  ]);
  const { forced, paths } = configCandidates({
    root,
    sysname: machine.sysname,
    ...environmentOf(environment.stdout),
  });
  if (forced !== null) return portOf(await $.fs.read(forced).catch(() => undefined));
  for (const path of paths) {
    if (await $.fs.exists(path).catch(() => false)) {
      return portOf(await $.fs.read(path).catch(() => undefined));
    }
  }
  return DEFAULT_PORT;
}

async function refreshPort($: EngineInterface) {
  const configured = await readConfiguredPort($);
  await update($, port, () => configured);
}

const answers = async ($: EngineInterface, url: string) => {
  try {
    return (await $.http.fetch(url)).ok;
  } catch {
    return null;
  }
};

// A port that accepts and never answers would hold a probe: the next tick waits for it.
async function probe($: EngineInterface) {
  if (isProbing) return;
  isProbing = true;
  try {
    const listening = await read($, port);
    const isAnswering = (await answers($, healthUrl(listening))) !== null;
    const isDashboardServed = isAnswering && (await answers($, dashboardUrl(listening))) === true;
    const now = await $.clock.now();
    await update($, server, (current) => nextState(current, { isAnswering, isDashboardServed }, now));
  } finally {
    isProbing = false;
  }
}

async function start($: EngineInterface) {
  const since = await $.clock.now();
  await update($, server, (): ServerState => ({ kind: 'starting', since }));
  await refreshPort($).catch(() => undefined);
  const ran = await $.process.run(launchArgv(await $.session.root())).catch(() => undefined);
  if (ran?.exitCode === 0) {
    $.ui.toast(`ReviewFlow server starting · log in ${LOG_PATH}`);
    return;
  }
  await update($, server, (): ServerState => ({ kind: 'down', hasFailedLaunch: true }));
  $.ui.toast('The ReviewFlow server could not be started');
}

type Look = { mark: string; words: string; color?: string; isDim?: boolean };

function lookOf(state: ServerState | null): Look {
  if (state?.kind === 'up') return { mark: '●', words: 'server', color: 'green' };
  if (state?.kind === 'starting') return { mark: '◌', words: 'server starting…', color: 'yellow' };
  if (state?.kind === 'down' && state.hasFailedLaunch) {
    return { mark: '○', words: `server · see ${LOG_PATH}`, color: 'red' };
  }
  return { mark: '○', words: 'server', isDim: true };
}

export const register: Register = (on) => {
  on('session.start', async ($, e, next) => {
    const started = await next(e);
    const active = await isReviewFlowCheckout($);
    await update($, isActive, () => active);
    if (active) {
      await refreshPort($).catch(() => undefined);
      void probe($).catch(() => undefined);
      prober ??= $.clock.every(PROBE_MS, () => void probe($).catch(() => undefined));
    }
    return started;
  });

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || !(await read($, isActive))) return next(e);
    const { Box, Button, Link, Text } = $.ui.resolve(e);
    const [state, listening] = await Promise.all([read($, server), read($, port)]);
    const look = lookOf(state);
    const isRunning = state?.kind === 'up' || state?.kind === 'starting';
    const isServed = state?.kind === 'up' && state.isDashboardServed;
    const beneath = await next(e);
    return (
      <Box flexDirection="column">
        <Box key="dev-servers" flexDirection="row" gap={1} width={e.props.bodyColumns}>
          <Text dimColor>{`⚙ reviewflow :${listening}`}</Text>
          <Text color={look.color} dimColor={look.isDim}>{`${look.mark} ${look.words}`}</Text>
          {state?.kind === 'up' && (
            <Text color={isServed ? 'green' : undefined} dimColor={!isServed}>
              {`${isServed ? '●' : '○'} dashboard`}
            </Text>
          )}
          {!isRunning && (
            <Button
              key="start-server"
              label="start"
              plain
              onPress={() => void start($).catch(() => undefined)}
            />
          )}
          {isServed && <Link href={dashboardUrl(listening)} label="open ↗" />}
        </Box>
        {beneath}
      </Box>
    );
  }).catch(($, e, next) => next(e));
};
