import type { HealthTone } from '@/frontend/modules/systemHealth/entities/systemHealth.js';

export type HealthLineViewModel = {
  readonly tone: HealthTone;
  readonly label: string;
  readonly value: string;
  readonly valueClassName: string;
};

export type HealthPanelViewModel = {
  readonly tone: HealthTone;
  readonly pillLabel: string;
  readonly title: string;
  readonly versionTag: string;
  readonly recheckLabel: string;
  readonly lines: readonly HealthLineViewModel[];
};

export type ConnectionIndicatorViewModel = {
  readonly state: 'websocket' | 'polling' | 'offline';
  readonly label: string;
  readonly dotClassName: string;
};

export type PlatformInstructionsViewModel = {
  readonly installTitle: string;
  readonly installCommand: string;
  readonly loginCommand: string;
  readonly webhookTitle: string;
  readonly webhookPath: string;
  readonly webhookUrlLabel: string;
  readonly webhookUrl: string;
  readonly webhookDetails: readonly string[];
  readonly reload: string;
};

export type LoginNoticesViewModel = {
  readonly aiEngineTitle: string;
  readonly aiEngineInstruction: string;
  readonly aiEngineReload: string;
  /** Without a platform the notice keeps its generic title and no instructions. */
  readonly platformTitle: string;
  readonly platformTitleIsGeneric: boolean;
  readonly platformInstructions: PlatformInstructionsViewModel | null;
};

export type VersionUpdateButtonViewModel = {
  readonly id: 'version-check-btn' | 'version-update-btn';
  readonly action: 'check-for-updates' | 'trigger-version-update';
  readonly label: string;
  readonly defaultLabel: string;
  readonly tooltip: string | null;
  readonly disabled: boolean;
};

export type ManualUpdateViewModel = {
  readonly instruction: string;
  readonly command: string;
  readonly copyLabel: string;
};
