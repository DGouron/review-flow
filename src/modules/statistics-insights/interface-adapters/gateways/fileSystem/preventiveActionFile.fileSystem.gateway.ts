import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, normalize, resolve, sep } from 'node:path';

import type {
  PreventiveActionFileGateway,
  WriteSnippetResult,
} from '@/modules/statistics-insights/entities/teamIntelligence/preventiveActionFile.gateway.js';

const ALLOWED_RELATIVE_PREFIXES = [
  '.claude/rules/',
  '.claude/reviews/',
  '.github/',
  'docs/workshops/',
] as const;

function validateRelativeTargetPath(
  rawPath: string,
): { ok: true; normalized: string } | { ok: false; reason: string } {
  const trimmed = rawPath.trim();
  if (trimmed.length === 0) {
    return { ok: false, reason: 'Chemin de fichier requis' };
  }
  if (isAbsolute(trimmed) || trimmed.includes('\\') || trimmed.includes('..')) {
    return { ok: false, reason: 'Chemin relatif non autorisé' };
  }
  const normalized = normalize(trimmed).replaceAll('\\', '/');
  if (normalized.startsWith('/') || normalized.includes('..')) {
    return { ok: false, reason: 'Chemin relatif non autorisé' };
  }
  const segments = normalized.split('/');
  if (segments.some((segment) => segment.toLowerCase() === 'codeowners')) {
    return { ok: false, reason: 'La modification de CODEOWNERS est interdite' };
  }
  const allowed = ALLOWED_RELATIVE_PREFIXES.some((prefix) => normalized.startsWith(prefix));
  if (!allowed) {
    return { ok: false, reason: 'Répertoire cible non autorisé pour un snippet préventif' };
  }
  return { ok: true, normalized };
}

export class FileSystemPreventiveActionFileGateway implements PreventiveActionFileGateway {
  writeSnippet(
    projectPath: string,
    targetRelativePath: string,
    content: string,
  ): WriteSnippetResult {
    const validation = validateRelativeTargetPath(targetRelativePath);
    if (!validation.ok) {
      return validation;
    }

    const projectRoot = resolve(projectPath);
    const resolvedTarget = resolve(projectRoot, validation.normalized);
    if (!resolvedTarget.startsWith(`${projectRoot}${sep}`)) {
      return { ok: false, reason: 'Chemin hors du dépôt projet' };
    }

    try {
      mkdirSync(dirname(resolvedTarget), { recursive: true });
      writeFileSync(resolvedTarget, content, 'utf-8');
      return { ok: true, writtenRelativePath: validation.normalized };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return { ok: false, reason: message };
    }
  }
}
