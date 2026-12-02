import type { ServerState } from '../types';

export const DEFAULT_PORT = 3000;
export const PROBE_MS = 5_000;
export const LAUNCH_GIVE_UP_MS = 3 * 60 * 1000;
export const LOG_PATH = '.logs/reviewflow.log';

export const healthUrl = (port: number) => `http://localhost:${port}/health`;
export const dashboardUrl = (port: number) => `http://localhost:${port}/dashboard/`;

export type ConfigPlaces = {
  root: string;
  configPath: string;
  xdgConfigHome: string;
  home: string;
  sysname: string;
};

function userConfigDirectory({ xdgConfigHome, home, sysname }: ConfigPlaces): string | null {
  if (xdgConfigHome !== '') return `${xdgConfigHome}/reviewflow`;
  if (home === '' || sysname === 'Windows_NT') return null;
  if (sysname === 'Darwin') return `${home}/Library/Application Support/reviewflow`;
  return `${home}/.config/reviewflow`;
}

/**
 * Where the server looks for its config, in its own order (src/frameworks/config/configLoader.ts,
 * resolveConfigPath): CONFIG_PATH, then config.json where `yarn dev` runs, then the user config
 * directory. The first that exists wins; CONFIG_PATH wins even when missing.
 */
export function configCandidates(places: ConfigPlaces): { forced: string | null; paths: string[] } {
  const userDirectory = userConfigDirectory(places);
  return {
    forced: places.configPath === '' ? null : places.configPath,
    paths: [
      `${places.root}/config.json`,
      ...(userDirectory === null ? [] : [`${userDirectory}/config.json`]),
    ],
  };
}

export function portOf(configText: string | undefined): number {
  if (configText === undefined) return DEFAULT_PORT;
  try {
    const port: unknown = JSON.parse(configText)?.server?.port;
    if (typeof port !== 'number' || !Number.isInteger(port) || port < 1 || port > 65535) {
      return DEFAULT_PORT;
    }
    return port;
  } catch {
    return DEFAULT_PORT;
  }
}

// Only the server goes to the background, its streams off the call's pipes: `$.process.run` reads
// until EOF. nohup lets it outlive a reload and the session.
const LAUNCH_SCRIPT = `mkdir -p "$1/.logs" && cd "$1" && (nohup yarn dev > "$1/${LOG_PATH}" 2>&1 < /dev/null &)`;

export const launchArgv = (root: string) => ['sh', '-c', LAUNCH_SCRIPT, 'sh', root] as const;

export const ENVIRONMENT_ARGV = [
  'sh',
  '-c',
  'printf "%s\\n%s\\n%s\\n" "${CONFIG_PATH:-}" "${XDG_CONFIG_HOME:-}" "${HOME:-}"',
] as const;

export function environmentOf(stdout: string) {
  const [configPath = '', xdgConfigHome = '', home = ''] = stdout.split('\n');
  return { configPath, xdgConfigHome, home };
}

export function nextState(
  current: ServerState | null,
  answer: { isAnswering: boolean; isDashboardServed: boolean },
  now: number,
): ServerState {
  if (answer.isAnswering) return { kind: 'up', isDashboardServed: answer.isDashboardServed };
  if (current?.kind === 'starting' && now - current.since < LAUNCH_GIVE_UP_MS) return current;
  const hasFailedLaunch =
    current?.kind === 'starting' || (current?.kind === 'down' && current.hasFailedLaunch);
  return { kind: 'down', hasFailedLaunch };
}
