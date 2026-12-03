import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const SOURCE_ROOT = join(process.cwd(), 'src');

function listUseCaseFiles(): string[] {
  return readdirSync(SOURCE_ROOT, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.usecase.ts'))
    .map((file) => `src/${file.split(sep).join('/')}`);
}

function isExported(statement: ts.Statement): boolean {
  if (!ts.canHaveModifiers(statement)) return false;
  const modifiers = ts.getModifiers(statement) ?? [];
  return modifiers.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);
}

function isCallable(initializer: ts.Expression | undefined): boolean {
  if (initializer === undefined) return false;
  return (
    ts.isArrowFunction(initializer) ||
    ts.isFunctionExpression(initializer) ||
    ts.isClassExpression(initializer)
  );
}

function declaredUseCaseNames(statement: ts.Statement): string[] {
  if ((ts.isClassDeclaration(statement) || ts.isFunctionDeclaration(statement)) && statement.name) {
    return [statement.name.text];
  }
  if (!ts.isVariableStatement(statement)) return [];
  return statement.declarationList.declarations
    .filter((declaration) => isCallable(declaration.initializer))
    .flatMap((declaration) => (ts.isIdentifier(declaration.name) ? [declaration.name.text] : []));
}

function exportListNames(statement: ts.Statement, localUseCases: ReadonlySet<string>): string[] {
  if (!ts.isExportDeclaration(statement) || statement.moduleSpecifier !== undefined) return [];
  if (statement.exportClause === undefined || !ts.isNamedExports(statement.exportClause)) return [];
  return statement.exportClause.elements
    .filter((element) => localUseCases.has((element.propertyName ?? element.name).text))
    .map((element) => element.name.text);
}

/** Every exported class or function of a use case file: each one is a use case. */
function exportedUseCaseNames(code: string): string[] {
  const { statements } = ts.createSourceFile('useCase.ts', code, ts.ScriptTarget.Latest);
  const localUseCases = new Set(statements.flatMap(declaredUseCaseNames));
  const exported = new Set<string>();
  for (const statement of statements) {
    const names = isExported(statement) ? declaredUseCaseNames(statement) : [];
    for (const name of [...names, ...exportListNames(statement, localUseCases)]) exported.add(name);
  }
  return [...exported];
}

describe('use case file rules (self-tests)', () => {
  it('finds the exported use case class', () => {
    const code = `export class CancelReviewUseCase { execute() {} }`;

    expect(exportedUseCaseNames(code)).toEqual(['CancelReviewUseCase']);
  });

  it('counts every exported function, so two function use cases are two use cases', () => {
    const code = `export function confirmReview() {}\nexport async function dismissReview() {}`;

    expect(exportedUseCaseNames(code)).toEqual(['confirmReview', 'dismissReview']);
  });

  it('counts an exported arrow function and an exported default function', () => {
    expect(exportedUseCaseNames(`export const loadQueue = async () => [];`)).toEqual(['loadQueue']);
    expect(exportedUseCaseNames(`export default function syncThreads() {}`)).toEqual([
      'syncThreads',
    ]);
  });

  it('counts a function exported through an export list', () => {
    const code = `function parkReview() {}\nfunction unparkReview() {}\nexport { parkReview, unparkReview };`;

    expect(exportedUseCaseNames(code)).toEqual(['parkReview', 'unparkReview']);
  });

  it('ignores types, interfaces, constants and private helpers', () => {
    const code = [
      `export type ReviewJobTarget = { jobId: string };`,
      `export interface CancelDependencies { now(): Date }`,
      `export const MAX_ATTEMPTS = 3;`,
      `function isStale() { return false; }`,
      `export class CancelReviewUseCase {}`,
    ].join('\n');

    expect(exportedUseCaseNames(code)).toEqual(['CancelReviewUseCase']);
  });

  it('counts an overloaded function once', () => {
    const code = `export function load(id: string): void;\nexport function load(id: number): void;\nexport function load(id: unknown): void {}`;

    expect(exportedUseCaseNames(code)).toEqual(['load']);
  });
});

describe('use case file rules (src)', () => {
  const useCaseFiles = listUseCaseFiles();

  it('scans backend and frontend use cases, so the rule is not vacuous', () => {
    expect(useCaseFiles).toContain(
      'src/modules/review-execution/usecases/confirmPendingReview.usecase.ts',
    );
    expect(useCaseFiles).toContain(
      'src/frontend/modules/reviewQueue/usecases/cancelReview.usecase.ts',
    );
  });

  it('holds exactly one use case per file', () => {
    const violations = useCaseFiles.flatMap((file) => {
      const names = exportedUseCaseNames(readFileSync(join(process.cwd(), file), 'utf-8'));
      return names.length === 1 ? [] : [`${file}: ${names.length} use cases (${names.join(', ')})`];
    });

    expect(violations).toEqual([]);
  });
});
