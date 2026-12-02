import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import { describe, expect, it } from 'vitest';

const FRONTEND_ROOT = join(process.cwd(), 'src', 'frontend');

const ADAPTER_SUFFIXES = [
  '.http.gateway.ts',
  '.realtime.gateway.ts',
  '.storage.gateway.ts',
  '.usecase.ts',
  '.presenter.ts',
  '.viewModel.ts',
  '.view.ts',
  '.controller.ts',
  '.composition.ts',
  '.main.ts',
];

const SUFFIXES_BY_LAYER: Record<string, readonly string[]> = {
  usecases: ['.usecase.ts'],
  'interface-adapters/gateways': [
    '.http.gateway.ts',
    '.realtime.gateway.ts',
    '.storage.gateway.ts',
  ],
  'interface-adapters/presenters': ['.presenter.ts'],
  'interface-adapters/viewModels': ['.viewModel.ts'],
  'interface-adapters/views': ['.view.ts'],
  'interface-adapters/controllers': ['.controller.ts'],
};

const MODULE_ROOT_SUFFIXES = ['.composition.ts', '.translations.ts'];

function listFiles(directory: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory)) {
    const fullPath = join(directory, entry);
    if (statSync(fullPath).isDirectory()) files.push(...listFiles(fullPath));
    else files.push(fullPath);
  }
  return files;
}

function toFrontendPath(absolutePath: string): string {
  return relative(FRONTEND_ROOT, absolutePath).split(sep).join('/');
}

/** `frontendPath` is relative to src/frontend, e.g. `modules/serverStatus/usecases/load.usecase.ts`. */
function layerSuffixViolation(frontendPath: string): string | null {
  const segments = frontendPath.split('/');
  const fileName = segments.at(-1) ?? '';
  const endsWithOneOf = (suffixes: readonly string[]): boolean =>
    suffixes.some((suffix) => fileName.endsWith(suffix));

  if (segments[0] === 'main') {
    return endsWithOneOf(['.main.ts'])
      ? null
      : `${frontendPath}: composition roots end with .main.ts`;
  }
  if (segments[0] !== 'modules') return null;
  if (segments.length === 3) {
    return endsWithOneOf(MODULE_ROOT_SUFFIXES)
      ? null
      : `${frontendPath}: a module root only holds .composition.ts and .translations.ts`;
  }
  const layer =
    segments[2] === 'interface-adapters' ? `interface-adapters/${segments[3]}` : segments[2];
  if (layer === 'entities') {
    return endsWithOneOf(ADAPTER_SUFFIXES)
      ? `${frontendPath}: entities hold no adapter, use case or composition`
      : null;
  }
  const allowedSuffixes = SUFFIXES_BY_LAYER[layer];
  if (!allowedSuffixes) return `${frontendPath}: unknown layer "${layer}"`;
  return endsWithOneOf(allowedSuffixes)
    ? null
    : `${frontendPath}: files in ${layer} end with ${allowedSuffixes.join(' or ')}`;
}

function foreignModuleImports(frontendPath: string, code: string): string[] {
  const segments = frontendPath.split('/');
  if (segments[0] !== 'modules') return [];
  const ownModule = segments[1];
  return [...code.matchAll(/from\s+['"]@\/frontend\/modules\/([^/'"]+)\//g)]
    .map((match) => match[1])
    .filter((importedModule) => importedModule !== ownModule);
}

function assignsGlobal(code: string): boolean {
  return /\b(?:window|globalThis|self)\.[A-Za-z_$][\w$]*\s*=(?!=)/.test(code);
}

function hasInlineHandler(code: string): boolean {
  return /<[a-zA-Z][^>]*\son[a-z]+\s*=/.test(code);
}

describe('frontend architecture rules (self-tests)', () => {
  it('accepts every layer suffix in its own layer', () => {
    expect(layerSuffixViolation('main/app.main.ts')).toBeNull();
    expect(layerSuffixViolation('modules/queue/queue.composition.ts')).toBeNull();
    expect(layerSuffixViolation('modules/queue/queue.translations.ts')).toBeNull();
    expect(layerSuffixViolation('modules/queue/entities/review.ts')).toBeNull();
    expect(layerSuffixViolation('modules/queue/entities/review.gateway.ts')).toBeNull();
    expect(layerSuffixViolation('modules/queue/usecases/loadQueue.usecase.ts')).toBeNull();
    expect(
      layerSuffixViolation('modules/queue/interface-adapters/gateways/queue.http.gateway.ts'),
    ).toBeNull();
    expect(
      layerSuffixViolation('modules/queue/interface-adapters/gateways/queue.realtime.gateway.ts'),
    ).toBeNull();
    expect(
      layerSuffixViolation('modules/queue/interface-adapters/gateways/queue.storage.gateway.ts'),
    ).toBeNull();
    expect(
      layerSuffixViolation('modules/queue/interface-adapters/presenters/queue.presenter.ts'),
    ).toBeNull();
    expect(
      layerSuffixViolation('modules/queue/interface-adapters/viewModels/queue.viewModel.ts'),
    ).toBeNull();
    expect(layerSuffixViolation('modules/queue/interface-adapters/views/queue.view.ts')).toBeNull();
    expect(
      layerSuffixViolation('modules/queue/interface-adapters/controllers/queue.controller.ts'),
    ).toBeNull();
  });

  it('rejects a file without its layer suffix, in an unknown layer or in the wrong layer', () => {
    expect(layerSuffixViolation('main/app.ts')).not.toBeNull();
    expect(layerSuffixViolation('modules/queue/helpers.ts')).not.toBeNull();
    expect(layerSuffixViolation('modules/queue/usecases/loadQueue.ts')).not.toBeNull();
    expect(layerSuffixViolation('modules/queue/utils/format.ts')).not.toBeNull();
    expect(
      layerSuffixViolation('modules/queue/interface-adapters/gateways/queue.gateway.ts'),
    ).not.toBeNull();
    expect(
      layerSuffixViolation('modules/queue/interface-adapters/views/queue.presenter.ts'),
    ).not.toBeNull();
    expect(layerSuffixViolation('modules/queue/entities/queue.presenter.ts')).not.toBeNull();
  });

  it('detects an import of another module', () => {
    const code = `import { x } from '@/frontend/modules/team/entities/x.js';\nimport { y } from '@/frontend/modules/queue/entities/y.js';`;

    expect(foreignModuleImports('modules/queue/usecases/a.usecase.ts', code)).toEqual(['team']);
    expect(foreignModuleImports('shared/foundation/html.ts', code)).toEqual([]);
  });

  it('detects a global assignment but not a comparison or a read', () => {
    expect(assignsGlobal('window.openSettings = openSettings;')).toBe(true);
    expect(assignsGlobal('globalThis.reviewflow = {};')).toBe(true);
    expect(assignsGlobal('if (window.location === previous) {}')).toBe(false);
    expect(assignsGlobal('const host = window.location.host;')).toBe(false);
  });

  it('detects an inline event handler attribute', () => {
    expect(hasInlineHandler('<button onclick="refresh()">')).toBe(true);
    expect(hasInlineHandler('<select class="x" onchange=pick()>')).toBe(true);
    expect(hasInlineHandler('<button data-action="refresh">')).toBe(false);
  });
});

describe('frontend architecture rules (src/frontend)', () => {
  const sourceFiles = listFiles(FRONTEND_ROOT).filter(
    (file) => file.endsWith('.ts') || file.endsWith('.html'),
  );
  const typescriptFiles = sourceFiles.filter((file) => file.endsWith('.ts'));

  it('scans the reference slice, so the rules are not vacuous', () => {
    const scanned = typescriptFiles.map(toFrontendPath);

    expect(scanned).toContain('main/app.main.ts');
    expect(scanned).toContain('modules/serverStatus/usecases/loadServerStatus.usecase.ts');
  });

  it('gives every module and composition root file its layer suffix', () => {
    const violations = typescriptFiles
      .map((file) => layerSuffixViolation(toFrontendPath(file)))
      .filter((violation) => violation !== null);

    expect(violations).toEqual([]);
  });

  it('never lets a module import another module', () => {
    const violations = typescriptFiles.flatMap((file) =>
      foreignModuleImports(toFrontendPath(file), readFileSync(file, 'utf-8')).map(
        (importedModule) => `${toFrontendPath(file)} imports module ${importedModule}`,
      ),
    );

    expect(violations).toEqual([]);
  });

  it('never assigns a browser global', () => {
    const violations = typescriptFiles
      .filter((file) => assignsGlobal(readFileSync(file, 'utf-8')))
      .map(toFrontendPath);

    expect(violations).toEqual([]);
  });

  it('never uses an inline event handler attribute', () => {
    const violations = sourceFiles
      .filter((file) => hasInlineHandler(readFileSync(file, 'utf-8')))
      .map(toFrontendPath);

    expect(violations).toEqual([]);
  });
});
