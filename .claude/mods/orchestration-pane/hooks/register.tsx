import { atom, read, update } from 'claude-code';
import type { EngineInterface, Register, Timer } from 'claude-code';

import type { OrchestrationPlan, PullsReading } from '../types';
import { boardOf, lotOfBranch, mergeCheckPrompt, specOfBranch, statusLineOf, summaryOf } from './board';
import { lotsOf, titleOf } from './lotsTable';
import { drawEmpty, drawPane } from './pane';
import { PLANS_FOLDER, planFilesOf, planNameOf, planPathFor, specOfPlanFile } from './planChoice';
import { GH_PULL_LIST, problemOf, pullsFrom } from './pulls';

const PANE = 'orchestration-pane';
const PANE_TITLE = 'Orchestration';
const COMMAND = 'orchestration';

/** A stack moves at the pace of reviews: reading `gh` every two minutes misses nothing. */
export const REFRESH_MS = 120_000;
/** `gh` is slow: a read asked sooner than this after the last one reuses what that one brought. */
export const MIN_READ_GAP_MS = 15_000;
const GH_TIMEOUT_MS = 20_000;
const MINUTE_MS = 60_000;

const NO_READING: PullsReading = { pulls: null, problem: null, readAt: null };

const plan = atom({ plugin: 'orchestration-pane', key: 'plan' } as const, null);
const pulls = atom({ plugin: 'orchestration-pane', key: 'pulls' } as const, NO_READING);
const isDismissed = atom({ plugin: 'orchestration-pane', key: 'isDismissed' } as const, false);

let refresher: Timer | undefined;
let lastReadStartedAt: number | null = null;
let isReading = false;

const USAGE = 'Usage: /orchestration <plan>, a spec number (244) or a path in docs/plans/.';

async function planFiles($: EngineInterface, root: string): Promise<string[]> {
  const entries = await $.fs.list(`${root}/${PLANS_FOLDER}`).catch(() => []);
  return planFilesOf(entries.filter((entry) => entry.kind === 'file').map((entry) => entry.name));
}

/** The plan at a path, or why the tab cannot follow it. */
async function loadPlan($: EngineInterface, path: string): Promise<OrchestrationPlan | string> {
  const text = await $.fs.read(path).catch(() => null);
  if (text === null) return `No plan at ${path} in this checkout.`;
  const lots = lotsOf(text);
  if (lots === null || lots.length === 0) {
    return `${path} has no lots table (columns Spec, Lot, Base branch, Wave).`;
  }
  return { path, spec: specOfPlanFile(path), title: titleOf(text, planNameOf(path)), lots };
}

async function currentBranch($: EngineInterface): Promise<string | null> {
  const ran = await $.process.run(['git', 'rev-parse', '--abbrev-ref', 'HEAD']).catch(() => null);
  return ran === null || ran.exitCode !== 0 ? null : ran.stdout.trim();
}

/** The plan one of whose lots the session's branch belongs to; null on any other branch, with no plan read. */
async function planOfBranch($: EngineInterface): Promise<OrchestrationPlan | null> {
  const branch = await currentBranch($);
  if (branch === null || specOfBranch(branch) === null) return null;
  const root = await $.session.root();
  for (const file of await planFiles($, root)) {
    const loaded = await loadPlan($, `${root}/${PLANS_FOLDER}/${file}`);
    if (typeof loaded !== 'string' && lotOfBranch(loaded.lots, branch) !== null) return loaded;
  }
  return null;
}

async function showStatus($: EngineInterface) {
  const followed = await read($, plan);
  if (followed === null) return;
  const { pulls: known } = await read($, pulls);
  $.ui.status(statusLineOf(planNameOf(followed.path), boardOf(followed.lots, known)));
}

async function readingOf($: EngineInterface, previous: PullsReading, now: number): Promise<PullsReading> {
  const ran = await $.process
    .run(GH_PULL_LIST, { timeoutMs: GH_TIMEOUT_MS })
    .catch((error: unknown) => (error instanceof Error ? error.message : 'gh could not start'));
  if (typeof ran === 'string') return { ...previous, problem: `gh unavailable: ${ran}` };
  if (ran.exitCode !== 0) return { ...previous, problem: `gh unavailable: ${problemOf(ran.exitCode, ran.stderr)}` };
  const listed = pullsFrom(ran.stdout);
  if (listed === null) return { ...previous, problem: 'gh printed no pull request list' };
  return { pulls: listed, problem: null, readAt: now };
}

/** Reads the pull requests through `gh`, at most once per gap; a failed read keeps the last list and says why. */
async function readPulls($: EngineInterface) {
  const now = await $.clock.now();
  if (isReading || (lastReadStartedAt !== null && now - lastReadStartedAt < MIN_READ_GAP_MS)) return;
  isReading = true;
  lastReadStartedAt = now;
  try {
    const reading = await readingOf($, await read($, pulls), now);
    await update($, pulls, () => reading);
  } finally {
    isReading = false;
  }
  await showStatus($);
}

/** Reads the plan file again, in case its lots changed; a plan gone from the checkout keeps the last one drawn. */
async function refresh($: EngineInterface) {
  const followed = await read($, plan);
  if (followed === null) return;
  const loaded = await loadPlan($, followed.path);
  if (typeof loaded !== 'string') {
    await update($, plan, (current) => (current?.path === loaded.path ? loaded : current));
  }
  await readPulls($);
}

function startRefreshing($: EngineInterface) {
  refresher ??= $.clock.every(REFRESH_MS, () => void refresh($).catch(() => undefined));
}

function stopRefreshing() {
  refresher?.cancel();
  refresher = undefined;
}

async function isPaneOpen($: EngineInterface): Promise<boolean> {
  return (await $.ui.panes()).some((pane) => pane.id === PANE);
}

/** Follows a plan: the tab opens on it unless the person closed it and did not ask again. */
async function follow($: EngineInterface, followed: OrchestrationPlan, isAsked: boolean) {
  await update($, plan, () => followed);
  if (isAsked) await update($, isDismissed, () => false);
  else if (await read($, isDismissed)) return;
  await $.ui.open({ id: PANE, title: PANE_TITLE });
  startRefreshing($);
  $.clock.after(0, () => void readPulls($).catch(() => undefined));
}

/** At start, or after a reload: keep following the plan already followed, else the one of the session's branch. */
async function resume($: EngineInterface) {
  if ((await read($, plan)) !== null) {
    if (await isPaneOpen($)) startRefreshing($);
    return;
  }
  const ofBranch = await planOfBranch($);
  if (ofBranch !== null) await follow($, ofBranch, false);
}

async function planAskedBy($: EngineInterface, argument: string): Promise<OrchestrationPlan | string> {
  if (argument === '') return (await read($, plan)) ?? (await planOfBranch($)) ?? USAGE;
  const root = await $.session.root();
  const path = planPathFor(argument, root, await planFiles($, root));
  if (path === null) return `No plan ${argument} in ${PLANS_FOLDER}/ of this checkout.`;
  return loadPlan($, path);
}

function minutesAgo(readAt: number, now: number): string {
  const minutes = Math.max(0, Math.floor((now - readAt) / MINUTE_MS));
  return minutes === 0 ? 'just now' : `${minutes} min ago`;
}

function ghProblemOf(reading: PullsReading, now: number): string | null {
  if (reading.problem === null) return null;
  if (reading.readAt === null) return `${reading.problem}. Pull requests not shown.`;
  return `${reading.problem}. Showing the read of ${minutesAgo(reading.readAt, now)}.`;
}

function freshnessOf(reading: PullsReading, now: number): string {
  if (reading.readAt !== null) return `read ${minutesAgo(reading.readAt, now)}`;
  return reading.problem === null ? 'reading gh…' : 'gh not read';
}

export const register: Register = (on) => {
  on('session.start', async ($, e, next) => {
    const started = await next(e);
    await $.command.register({
      name: COMMAND,
      description: 'Opens the Orchestration tab on a plan with a lots table (/orchestration 244); alone, closes it.',
      argumentHint: '<spec number | plan path>',
      immediate: true,
    });
    $.clock.after(0, () => void resume($).catch(() => undefined));
    return started;
  });

  on('command.run', { command: COMMAND }, async ($, e) => {
    const argument = e.args.trim();
    if (argument === '' && (await isPaneOpen($))) {
      stopRefreshing();
      await update($, isDismissed, () => true);
      await $.ui.close({ id: PANE });
      return { text: 'Orchestration tab closed.' };
    }
    const asked = await planAskedBy($, argument);
    if (typeof asked === 'string') return { text: asked };
    await follow($, asked, true);
    return { text: `Orchestration tab opened on ${planNameOf(asked.path)}: ${asked.lots.length} lots.` };
  }).catch(() => ({ text: 'The Orchestration tab could not open.' }));

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const tags = $.ui.resolve(e);
    const [followed, reading, now] = await Promise.all([read($, plan), read($, pulls), $.clock.now()]);
    if (followed === null) return drawEmpty(tags);
    const board = boardOf(followed.lots, reading.pulls);
    return drawPane(
      tags,
      {
        heading: `${planNameOf(followed.path)} · ${followed.title}`,
        summary: `${summaryOf(board)} · ${freshnessOf(reading, now)}`,
        board,
        ghProblem: ghProblemOf(reading, now),
      },
      {
        onAskBeforeMerge: (row) => void $.prompt.fill({ text: mergeCheckPrompt(row) }).catch(() => undefined),
      },
    );
  });

  on('ui.close', { id: PANE }, async ($, e, next) => {
    stopRefreshing();
    if (e.origin.kind === 'person') await update($, isDismissed, () => true);
    return next(e);
  }).catch(($, e, next) => next(e));
};
