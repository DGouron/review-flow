export type ServerState =
  | { kind: 'up'; isDashboardServed: boolean }
  | { kind: 'down'; hasFailedLaunch: boolean }
  | { kind: 'starting'; since: number };

declare module 'claude-code' {
  interface PluginState {
    'dev-servers': {
      isActive: boolean;
      port: number;
      server: ServerState | null;
    };
  }
}
