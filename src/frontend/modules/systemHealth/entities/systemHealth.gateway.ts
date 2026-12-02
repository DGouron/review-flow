import type { LinkEvent } from '@/frontend/modules/systemHealth/entities/connectionState.js';
import type { UpdateRequestOutcome } from '@/frontend/modules/systemHealth/entities/versionUpdate.js';
import type { ProjectPlatform } from '@/frontend/shared/shell/projectSelection.js';
import type { ServerVersion } from '@/frontend/shared/shell/serverStatusFeed.js';

export type AiEngineStatus = {
  readonly available: boolean;
  readonly statusLabel: string | null;
  readonly version: string | null;
  readonly message: string | null;
  readonly remediation: string | null;
};

export interface AiEngineStatusGateway {
  /** Rejects when the server cannot be reached. */
  fetchStatus(projectPath: string | null): Promise<AiEngineStatus>;
}

export type PlatformCliStatus = {
  readonly available: boolean;
  readonly authenticated: boolean;
  readonly username: string | null;
  readonly message: string | null;
};

export interface PlatformCliGateway {
  /** Rejects when the server cannot be reached. */
  fetchStatus(platform: ProjectPlatform): Promise<PlatformCliStatus>;
}

export interface VersionUpdateGateway {
  /** Rejects when the server cannot be reached. */
  checkForUpdates(): Promise<ServerVersion>;
  /** Rejects when the server cannot be reached. */
  requestUpdate(): Promise<UpdateRequestOutcome>;
  /** Rejects when the server cannot be reached. */
  isServerUp(): Promise<boolean>;
}

export interface ConnectionEventsGateway {
  onLinkEvent(listener: (event: LinkEvent) => void): () => void;
}
