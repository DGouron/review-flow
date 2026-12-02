export type GateLight = 'unknown' | 'pass' | 'fail';

export type GateSite = 'edit' | 'commit' | 'push' | 'agent';

export type ManualCheck = 'verify' | 'lint' | 'typecheck';

export type SettingsGate =
  | 'no-barrel-exports'
  | 'enforce-dependency-rule'
  | 'enforce-gateway-port-purity'
  | 'enforce-presenter-class'
  | 'protect-main-branch'
  | 'pre-commit-gate'
  | 'verify-spec-updated'
  | 'protect-main-push'
  | 'require-spec';

export type GateLights = Record<SettingsGate | ManualCheck, GateLight>;

declare module 'claude-code' {
  interface PluginState {
    'gate-lights': {
      lights: GateLights;
    };
  }
}
