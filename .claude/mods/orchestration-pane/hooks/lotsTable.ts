import type { Lot } from '../types';

const REQUIRED_COLUMNS = { spec: 'spec', name: 'lot', baseBranch: 'base branch', wave: 'wave' } as const;

const cellsOf = (line: string): string[] =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());

const isTableLine = (line: string) => line.trim().startsWith('|');
const isSeparator = (line: string) => /^\|?[\s:|-]+\|?$/.test(line.trim()) && line.includes('-');
const unquoted = (cell: string) => cell.replaceAll('`', '').trim();

type ColumnIndexes = Record<keyof typeof REQUIRED_COLUMNS, number>;

function columnIndexesOf(header: string): ColumnIndexes | null {
  const names = cellsOf(header).map((cell) => unquoted(cell).toLowerCase());
  const indexes = {
    spec: names.indexOf(REQUIRED_COLUMNS.spec),
    name: names.indexOf(REQUIRED_COLUMNS.name),
    baseBranch: names.indexOf(REQUIRED_COLUMNS.baseBranch),
    wave: names.indexOf(REQUIRED_COLUMNS.wave),
  };
  return Object.values(indexes).every((index) => index >= 0) ? indexes : null;
}

function lotOf(line: string, columns: ColumnIndexes): Lot | null {
  const cells = cellsOf(line).map(unquoted);
  const lot = {
    spec: cells[columns.spec] ?? '',
    name: cells[columns.name] ?? '',
    baseBranch: cells[columns.baseBranch] ?? '',
    wave: cells[columns.wave] ?? '',
  };
  return /^\d+$/.test(lot.spec) && lot.name !== '' ? lot : null;
}

/** The lots of the first table whose header names Spec, Lot, Base branch and Wave; null when the plan has none. */
export function lotsOf(markdown: string): Lot[] | null {
  const lines = markdown.split('\n');
  for (let at = 0; at < lines.length - 1; at++) {
    const header = lines[at] ?? '';
    if (!isTableLine(header) || !isSeparator(lines[at + 1] ?? '')) continue;
    const columns = columnIndexesOf(header);
    if (columns === null) continue;
    const rows: string[] = [];
    for (let row = at + 2; row < lines.length && isTableLine(lines[row] ?? ''); row++) {
      rows.push(lines[row] ?? '');
    }
    return rows.map((row) => lotOf(row, columns)).filter((lot): lot is Lot => lot !== null);
  }
  return null;
}

/** The plan's first heading, without its marks; the fallback when it has none. */
export function titleOf(markdown: string, fallback: string): string {
  const heading = /^#\s+(.+)$/m.exec(markdown)?.[1]?.trim();
  return heading === undefined || heading === '' ? fallback : heading;
}
