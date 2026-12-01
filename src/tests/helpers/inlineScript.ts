import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PROJECT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

export function readDashboardPage(fileName: string): string {
  return readFileSync(join(PROJECT_ROOT, 'src', 'dashboard', fileName), 'utf-8');
}

export function extractFunctionBody(source: string, functionName: string): string {
  const signatureIndex = source.indexOf(`function ${functionName}(`);
  if (signatureIndex === -1) return '';
  const firstBraceIndex = source.indexOf('{', signatureIndex);
  if (firstBraceIndex === -1) return '';
  let depth = 1;
  let cursor = firstBraceIndex + 1;
  while (depth > 0 && cursor < source.length) {
    if (source[cursor] === '{') depth += 1;
    if (source[cursor] === '}') depth -= 1;
    cursor += 1;
  }
  return source.substring(signatureIndex, cursor);
}
