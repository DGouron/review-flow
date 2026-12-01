import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { ProjectConfig } from '@/config/projectConfig.js';
import { parseProjectConfig } from '@/config/projectConfig.js';
import type {
  ProjectConfigGateway,
  ProjectConfigReadResult,
  ProjectConfigWriteResult,
} from '@/modules/cli-configuration/entities/projectConfig/projectConfig.gateway.js';

function resolveConfigPath(projectPath: string): string {
  return join(projectPath, '.claude', 'reviews', 'config.json');
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** A review setting left null was absent from the file: writing it back keeps it absent. */
function fileContentOf(
  config: ProjectConfig,
  existingRaw: Record<string, unknown> | null,
): ProjectConfig | Record<string, unknown> {
  const base: Record<string, unknown> = { ...config };
  if (
    existingRaw !== null &&
    !('provider' in existingRaw) &&
    !('model' in existingRaw) &&
    config.provider === 'anthropic' &&
    config.model === config.defaultModel
  ) {
    delete base.provider;
    delete base.model;
  }
  if (config.review === undefined) return base;
  const writtenReview = Object.fromEntries(
    Object.entries(config.review).filter(([, value]) => value !== null),
  );
  return { ...base, review: writtenReview };
}

export class ProjectConfigFileSystemGateway implements ProjectConfigGateway {
  read(projectPath: string): ProjectConfigReadResult {
    const configPath = resolveConfigPath(projectPath);
    if (!existsSync(configPath)) {
      return { status: 'not-found' };
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(readFileSync(configPath, 'utf-8'));
    } catch {
      return { status: 'malformed' };
    }
    if (!isPlainObject(parsed)) {
      return { status: 'malformed' };
    }
    try {
      const config = parseProjectConfig(parsed);
      return { status: 'ok', config };
    } catch {
      return { status: 'malformed' };
    }
  }

  write(projectPath: string, config: ProjectConfig): ProjectConfigWriteResult {
    const configPath = resolveConfigPath(projectPath);
    const tempPath = configPath + '.tmp';
    let existingRaw: Record<string, unknown> | null = null;
    if (existsSync(configPath)) {
      try {
        const parsed: unknown = JSON.parse(readFileSync(configPath, 'utf-8'));
        if (isPlainObject(parsed)) {
          existingRaw = parsed;
        }
      } catch {
        existingRaw = null;
      }
    }
    try {
      writeFileSync(tempPath, JSON.stringify(fileContentOf(config, existingRaw), null, 2), 'utf-8');
      renameSync(tempPath, configPath);
      return { ok: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { ok: false, reason: message };
    }
  }
}
