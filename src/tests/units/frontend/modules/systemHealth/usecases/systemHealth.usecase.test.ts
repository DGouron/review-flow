import type {
  AiEngineStatus,
  AiEngineStatusGateway,
  PlatformCliGateway,
  PlatformCliStatus,
  VersionUpdateGateway,
} from '@/frontend/modules/systemHealth/entities/systemHealth.gateway.js';
import type { UpdateRequestOutcome } from '@/frontend/modules/systemHealth/entities/versionUpdate.js';
import { CheckAiEngineUseCase } from '@/frontend/modules/systemHealth/usecases/checkAiEngine.usecase.js';
import { CheckForUpdatesUseCase } from '@/frontend/modules/systemHealth/usecases/checkForUpdates.usecase.js';
import { CheckPlatformCliUseCase } from '@/frontend/modules/systemHealth/usecases/checkPlatformCli.usecase.js';
import { CheckServerRestartedUseCase } from '@/frontend/modules/systemHealth/usecases/checkServerRestarted.usecase.js';
import { RequestVersionUpdateUseCase } from '@/frontend/modules/systemHealth/usecases/requestVersionUpdate.usecase.js';
import type { ProjectPlatform } from '@/frontend/shared/shell/projectSelection.js';
import type { ServerVersion } from '@/frontend/shared/shell/serverStatusFeed.js';

const ENGINE: AiEngineStatus = {
  available: true,
  statusLabel: null,
  version: null,
  message: null,
  remediation: null,
};

class StubAiEngineStatusGateway implements AiEngineStatusGateway {
  requestedPaths: Array<string | null> = [];
  status: AiEngineStatus | Error = ENGINE;

  async fetchStatus(projectPath: string | null): Promise<AiEngineStatus> {
    this.requestedPaths.push(projectPath);
    if (this.status instanceof Error) throw this.status;
    return this.status;
  }
}

class StubPlatformCliGateway implements PlatformCliGateway {
  status: PlatformCliStatus | Error = {
    available: true,
    authenticated: true,
    username: null,
    message: null,
  };

  async fetchStatus(_platform: ProjectPlatform): Promise<PlatformCliStatus> {
    if (this.status instanceof Error) throw this.status;
    return this.status;
  }
}

class UnreachableVersionUpdateGateway implements VersionUpdateGateway {
  async checkForUpdates(): Promise<ServerVersion> {
    throw new TypeError('Failed to fetch');
  }

  async requestUpdate(): Promise<UpdateRequestOutcome> {
    throw new TypeError('Failed to fetch');
  }

  async isServerUp(): Promise<boolean> {
    throw new TypeError('Failed to fetch');
  }
}

describe('CheckAiEngineUseCase', () => {
  it('reports the version of an available engine without label, and hides the notice', async () => {
    const gateway = new StubAiEngineStatusGateway();
    gateway.status = { ...ENGINE, version: '2.1.0' };

    const check = await new CheckAiEngineUseCase(gateway).execute('/repos/api');

    expect(check).toEqual({
      health: { state: 'ok', detail: '2.1.0' },
      notice: 'hide',
      remediation: null,
    });
    expect(gateway.requestedPaths).toEqual(['/repos/api']);
  });

  it('leaves the notice as it is for an unavailable engine without remediation', async () => {
    const gateway = new StubAiEngineStatusGateway();
    gateway.status = { ...ENGINE, available: false, message: 'Claude CLI error' };

    expect(await new CheckAiEngineUseCase(gateway).execute(null)).toEqual({
      health: { state: 'error', detail: 'Claude CLI error' },
      notice: 'unchanged',
      remediation: '',
    });
  });

  it('reports a failed check when the server cannot be reached', async () => {
    const gateway = new StubAiEngineStatusGateway();
    gateway.status = new TypeError('Failed to fetch');

    expect((await new CheckAiEngineUseCase(gateway).execute(null)).health).toEqual({
      state: 'error',
      detail: null,
    });
  });
});

describe('CheckPlatformCliUseCase', () => {
  it('shows the notice of a missing CLI and keeps it on a failed check', async () => {
    const gateway = new StubPlatformCliGateway();
    gateway.status = { available: false, authenticated: false, username: null, message: null };
    const missing = await new CheckPlatformCliUseCase(gateway).execute('github');
    gateway.status = new TypeError('Failed to fetch');
    const failed = await new CheckPlatformCliUseCase(gateway).execute('github');

    expect(missing).toEqual({
      health: { platform: 'github', state: 'error', user: null, message: '' },
      notice: 'show',
    });
    expect(failed.notice).toBe('unchanged');
    expect(failed.health.message).toBeNull();
  });

  it('reads an authenticated CLI without username as an empty user', async () => {
    const check = await new CheckPlatformCliUseCase(new StubPlatformCliGateway()).execute('gitlab');

    expect(check.health).toEqual({ platform: 'gitlab', state: 'ok', user: '', message: null });
  });
});

describe('version update use cases', () => {
  it('fail softly when the server cannot be reached', async () => {
    const gateway = new UnreachableVersionUpdateGateway();

    expect(await new CheckForUpdatesUseCase(gateway).execute()).toEqual({ kind: 'failed' });
    expect(await new RequestVersionUpdateUseCase(gateway).execute()).toEqual({
      kind: 'failed',
      error: null,
    });
    expect(await new CheckServerRestartedUseCase(gateway).execute()).toBe(false);
  });
});
