import { atom, read, update } from 'claude-code';
import type { EngineInterface, PromptOrigin, Register } from 'claude-code';

import type { OverviewWorkspace } from '../types';
import { dockUnder, drawOverview } from './pane';
import {
  askOf,
  bareSkill,
  isTaskOpening,
  linkOf,
  specFiles,
  specSlugIn,
  TRACKER,
  trackerStatusOf,
} from './trail';
import { branchOf, headPathOf, isSharedBranch, worktreeOf } from './workspace';

const isActive = atom({ plugin: 'overview', key: 'isActive' } as const, false);
const workspace = atom({ plugin: 'overview', key: 'workspace' } as const, null);
const ask = atom({ plugin: 'overview', key: 'ask' } as const, null);
const skill = atom({ plugin: 'overview', key: 'skill' } as const, null);
const spec = atom({ plugin: 'overview', key: 'spec' } as const, null);
const link = atom({ plugin: 'overview', key: 'link' } as const, null);
const isFolded = atom({ plugin: 'overview', key: 'isFolded' } as const, true);

type $ = EngineInterface;

const PANES_OPENED = 'Every harness tab opened.';

const isPerson = (origin: PromptOrigin) => origin.kind === 'composer' || origin.kind === 'bridge';

const readText = ($: $, path: string) => $.fs.read(path).catch(() => undefined);
const exists = ($: $, path: string) => $.fs.exists(path).catch(() => false);

/** The checkout that ships these mods: they are installed per user, and show nothing elsewhere. */
async function isReviewFlowCheckout($: $) {
  const marketplace = await readText(
    $,
    `${await $.session.root()}/.claude/mods/.claude-plugin/marketplace.json`,
  );
  return marketplace?.includes('"reviewflow-mods"') === true;
}

async function readWorkspace($: $): Promise<OverviewWorkspace> {
  const [root, model] = await Promise.all([$.session.root(), $.session.model()]);
  const head = await readText($, headPathOf({ root, dotGit: await readText($, `${root}/.git`) }));
  return { model, branch: head === undefined ? null : branchOf(head), worktree: worktreeOf(root) };
}

async function linkKeyOf($: $): Promise<string | null> {
  const branch = (await read($, workspace))?.branch;
  if (branch == null || isSharedBranch(branch)) return null;
  return `link:${await $.session.root()}:${branch}`;
}

async function loadLink($: $) {
  const key = await linkKeyOf($);
  if (key === null) return;
  const stored = await $.store.get(key);
  if (typeof stored === 'string') await update($, link, () => linkOf(stored));
}

async function noteLink($: $, text: string) {
  const named = linkOf(text);
  if (named === null) return;
  await update($, link, () => named);
  const key = await linkKeyOf($);
  if (key !== null) await $.store.set(key, named.url);
}

/** The GitHub issue or pull request belongs to the branch: a switch leaves it behind. */
async function followBranch($: $) {
  const before = (await read($, workspace))?.branch;
  const current = await readWorkspace($);
  await update($, workspace, () => current);
  if (current.branch === before) return;
  await update($, link, () => null);
  await loadLink($);
}

async function readTrail($: $, slug: string) {
  const root = await $.session.root();
  const files = specFiles(slug);
  const [tracker, hasPlan, hasReport] = await Promise.all([
    readText($, `${root}/${TRACKER}`),
    exists($, `${root}/${files.plan}`),
    exists($, `${root}/${files.report}`),
  ]);
  return { slug, status: tracker === undefined ? null : trackerStatusOf(tracker, slug), hasPlan, hasReport };
}

/** Only a slug with a spec of its own: a plan or a report may be named after a stage of it. */
async function noteSpec($: $, text: string | undefined) {
  const slug = specSlugIn(text ?? '');
  if (slug === null) return;
  if (!(await exists($, `${await $.session.root()}/${specFiles(slug).spec}`))) return;
  const trail = await readTrail($, slug);
  await update($, spec, () => trail);
}

async function refreshSpec($: $) {
  const slug = (await read($, spec))?.slug;
  if (slug === undefined) return;
  const trail = await readTrail($, slug);
  await update($, spec, () => trail);
}

/** A skill this repository ships in .claude/skills/, as `/implement-feature` or the Skill tool. */
async function noteSkill($: $, named: string) {
  const bare = bareSkill(named);
  if (!(await exists($, `${await $.session.root()}/.claude/skills/${bare}/SKILL.md`))) return;
  await update($, skill, () => bare);
}

function filePathOf(input: object): string | undefined {
  const path: unknown = Reflect.get(input, 'file_path');
  return typeof path === 'string' ? path : undefined;
}

export const register: Register = (on) => {
  on('session.start', async ($, e, next) => {
    const started = await next(e);
    const active = await isReviewFlowCheckout($);
    await update($, isActive, () => active);
    if (!active) return started;
    await $.command.register({
      name: 'overview',
      description: 'Folds or unfolds the ReviewFlow Overview docked under every tab.',
      immediate: true,
    });
    await $.command.register({
      name: 'panes',
      description: 'Opens every ReviewFlow harness tab at once, the Overview docked under each.',
      immediate: true,
    });
    await followBranch($);
    return started;
  });

  on('prompt.submit', async ($, e, next) => {
    const entered = await next(e);
    if (!isPerson(e.origin) || !(await read($, isActive))) return entered;
    const words = askOf(e.text);
    if (e.turnId === undefined && isTaskOpening(words)) await update($, ask, () => words);
    await noteLink($, e.text);
    await noteSpec($, e.text);
    return entered;
  }).catch(($, e, next) => next(e));

  on('tool.call', { tool: ['Skill', 'Read', 'Edit', 'Write'] }, async ($, e, next) => {
    const ran = await next(e);
    if (e.agentId !== undefined || !(await read($, isActive))) return ran;
    if (e.tool === 'Skill') {
      await noteSkill($, e.skill);
      await noteSpec($, e.args);
    } else {
      await noteSpec($, filePathOf(e));
    }
    return ran;
  }).catch(($, e, next) => next(e));

  on('command.run', async ($, e, next) => {
    const ran = await next(e);
    if (!isPerson(e.origin) || !(await read($, isActive))) return ran;
    await noteSkill($, e.command);
    await noteSpec($, e.args);
    return ran;
  }).catch(($, e, next) => next(e));

  on('turn.complete', async ($, e, next) => {
    const answered = await next(e);
    if (e.agentId !== undefined || !(await read($, isActive))) return answered;
    await followBranch($);
    await noteLink($, e.answer);
    await refreshSpec($);
    return answered;
  }).catch(($, e, next) => next(e));

  // Each tab mod opens its own pane on /panes and hands on; nothing beneath answers a command a
  // plugin registered, so the overview gives the answer, wherever it sits in the chain.
  on('command.run', { command: 'panes' }, async ($, e, next) => {
    await next(e).catch(() => undefined);
    return { text: PANES_OPENED };
  }).catch(() => ({ text: PANES_OPENED }));

  on('command.run', { command: 'overview' }, async ($) => {
    const folded = await update($, isFolded, (isFoldedNow) => !isFoldedNow);
    return { text: folded ? 'Overview folded.' : 'Overview unfolded.' };
  });

  // Every tab, whichever mod draws it: its own body first, the overview docked under it. A mod
  // listed before this one in `enabledPlugins` answers first and never hands its tab down.
  on('ui.render', { component: 'Pane' }, async ($, e, next) => {
    const tab = await next(e);
    if (!(await read($, isActive))) return tab;
    const tags = $.ui.resolve(e);
    const [current, task, active, trail, named, folded] = await Promise.all([
      read($, workspace),
      read($, ask),
      read($, skill),
      read($, spec),
      read($, link),
      read($, isFolded),
    ]);
    const overview = drawOverview(tags, {
      workspace: current,
      ask: task,
      skill: active,
      spec: trail,
      link: named,
      bodyColumns: e.props.bodyColumns,
    });
    return dockUnder(tags, {
      tab,
      overview,
      bodyRows: e.props.scroll.bodyRows,
      isFolded: folded,
      onFold: () => void update($, isFolded, (isFoldedNow) => !isFoldedNow),
    });
  }).catch(($, e, next) => next(e));
};
