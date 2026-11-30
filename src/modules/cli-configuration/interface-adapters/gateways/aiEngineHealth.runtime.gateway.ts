import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import type { AiEngineHealthGateway } from '@/modules/cli-configuration/entities/aiEngineHealth/aiEngineHealth.gateway.js';
import type { AiEngineProbeResult } from '@/modules/cli-configuration/entities/aiEngineHealth/aiEngineHealth.js';
import type { AiProviderId } from '@/modules/shared-kernel/entities/aiProvider/aiProvider.js';

const execFileAsync = promisify(execFile);

export interface RuntimeAiEngineHealthDependencies {
  env?: NodeJS.ProcessEnv;
  runCommand?: (command: string, args: string[]) => Promise<{ stdout: string }>;
  fetchFn?: typeof fetch;
}

const DEFAULT_OLLAMA_HOST = 'http://127.0.0.1:11434';

export class RuntimeAiEngineHealthGateway implements AiEngineHealthGateway {
  private readonly env: NodeJS.ProcessEnv;
  private readonly runCommand: (command: string, args: string[]) => Promise<{ stdout: string }>;
  private readonly fetchFn: typeof fetch;

  constructor(deps: RuntimeAiEngineHealthDependencies = {}) {
    this.env = deps.env ?? process.env;
    this.runCommand =
      deps.runCommand ??
      (async (command, args) => {
        const { stdout } = await execFileAsync(command, args, { timeout: 5000 });
        return { stdout: String(stdout) };
      });
    this.fetchFn = deps.fetchFn ?? fetch;
  }

  async probe(provider: AiProviderId): Promise<AiEngineProbeResult> {
    if (provider === 'anthropic') {
      return this.probeAnthropic();
    }
    if (provider === 'openai') {
      return this.probeOpenAi();
    }
    if (provider === 'gemini') {
      return this.probeGemini();
    }
    return this.probeOllama();
  }

  private async probeAnthropic(): Promise<AiEngineProbeResult> {
    try {
      const { stdout } = await this.runCommand('claude', ['--version']);
      const version = stdout.trim() || 'ready';
      return { available: true, detail: version, remediation: null };
    } catch {
      return {
        available: false,
        detail: 'CLI Anthropic introuvable ou non authentifiée',
        remediation: 'claude login',
      };
    }
  }

  private probeOpenAi(): AiEngineProbeResult {
    const key = this.env.OPENAI_API_KEY?.trim() ?? '';
    if (key.length > 0) {
      return { available: true, detail: 'OPENAI_API_KEY configurée', remediation: null };
    }
    return {
      available: false,
      detail: 'Variable OPENAI_API_KEY absente',
      remediation: 'export OPENAI_API_KEY=sk-...',
    };
  }

  private probeGemini(): AiEngineProbeResult {
    const key = (this.env.GEMINI_API_KEY ?? this.env.GOOGLE_API_KEY ?? '').trim();
    if (key.length > 0) {
      return { available: true, detail: 'GEMINI_API_KEY configurée', remediation: null };
    }
    return {
      available: false,
      detail: 'Variable GEMINI_API_KEY ou GOOGLE_API_KEY absente',
      remediation: 'export GEMINI_API_KEY=...',
    };
  }

  private async probeOllama(): Promise<AiEngineProbeResult> {
    const host = (this.env.OLLAMA_HOST ?? DEFAULT_OLLAMA_HOST).replace(/\/+$/, '');
    try {
      const response = await this.fetchFn(`${host}/api/tags`);
      if (response.ok) {
        return { available: true, detail: host, remediation: null };
      }
      return {
        available: false,
        detail: `Ollama HTTP ${response.status}`,
        remediation: 'ollama serve',
      };
    } catch {
      return {
        available: false,
        detail: `Serveur Ollama inaccessible (${host})`,
        remediation: 'ollama serve',
      };
    }
  }
}
