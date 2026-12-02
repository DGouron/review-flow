export const PLANS_FOLDER = 'docs/plans';

const PLAN_FILE = /^(\d+)-.+\.plan\.md$/;

/** The spec number a plan file is named after (`244-frontend-….plan.md` → 244), null for any other name. */
export const specOfPlanFile = (path: string): string | null =>
  PLAN_FILE.exec(path.split('/').pop() ?? '')?.[1] ?? null;

/** The plan files of `docs/plans/` named after a spec, in the order of their numbers. */
export const planFilesOf = (names: readonly string[]): string[] =>
  names
    .filter((name) => PLAN_FILE.test(name))
    .sort((first, second) => first.localeCompare(second, 'en', { numeric: true }));

/**
 * Where the plan an argument names lies: a spec number is looked up in `docs/plans/`, anything else is a
 * path, relative to the checkout's root unless absolute. Null when a number names no plan file there.
 */
export function planPathFor(argument: string, root: string, planFiles: readonly string[]): string | null {
  const asked = argument.trim();
  if (/^\d+$/.test(asked)) {
    const file = planFiles.find((name) => specOfPlanFile(name) === asked);
    return file === undefined ? null : `${root}/${PLANS_FOLDER}/${file}`;
  }
  return asked.startsWith('/') ? asked : `${root}/${asked.replace(/^\.\//, '')}`;
}

/** The short name a plan goes by in the tab and the status line: its spec number, else its file name. */
export const planNameOf = (path: string): string =>
  specOfPlanFile(path) ?? path.split('/').pop() ?? path;
