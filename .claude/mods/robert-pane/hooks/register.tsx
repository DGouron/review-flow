import { atom, read, update } from 'claude-code';
import type { EngineInterface, Register } from 'claude-code';

import {
  BODY_MAX,
  DEFAULT_SOURCE,
  post,
  readExplanation,
  SOURCE_PATTERN,
  TITLE_MAX,
} from './explanation';
import { drawPane } from './pane';
import { stopOf, waitingOn } from './stop';

const PANE = 'robert-pane';
const PANE_TITLE = 'Robert';
const TOOL = 'mcp__robert-pane__robert_explain';

const explanations = atom({ plugin: 'robert-pane', key: 'explanations' } as const, []);
const shownId = atom({ plugin: 'robert-pane', key: 'shownId' } as const, null);
const isDismissed = atom({ plugin: 'robert-pane', key: 'isDismissed' } as const, false);

const TOOL_DESCRIPTION = [
  "Posts an explanation, in Robert's voice, to the Robert pane, where the person reads it live while",
  'working. Call it when a skill says to, or to keep a why in view after explaining it: a design',
  'decision, a Clean Architecture trade-off, why a test comes first. The pane doubles the',
  'conversation and never replaces it: print the same text in the reply. The body is markdown',
  'written in short sentences.',
].join(' ');

const INPUT_SCHEMA = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      maxLength: TITLE_MAX,
      description: 'What is explained, in a few words.',
    },
    body: {
      type: 'string',
      maxLength: BODY_MAX,
      description: 'The explanation itself, as markdown.',
    },
    source: {
      type: 'string',
      pattern: SOURCE_PATTERN,
      description: `Where it comes from, as a lowercase tag: implement-feature, tdd, review… Defaults to ${DEFAULT_SOURCE}.`,
    },
  },
  required: ['title', 'body'],
};

async function openPane($: EngineInterface) {
  await $.ui.open({ id: PANE, title: PANE_TITLE });
}

async function isPaneOpen($: EngineInterface): Promise<boolean> {
  return (await $.ui.panes()).some((pane) => pane.id === PANE);
}

async function openPaneUnasked($: EngineInterface) {
  if (await read($, isDismissed)) return;
  if (!(await isPaneOpen($))) await openPane($);
}

export const register: Register = (on) => {
  on('session.start', async ($, e, next) => {
    await $.tool.register({
      name: 'robert_explain',
      description: TOOL_DESCRIPTION,
      inputSchema: INPUT_SCHEMA,
    });
    await $.command.register({
      name: 'robert-pane',
      description: 'Opens or closes the Robert tab, where Robert explains.',
      immediate: true,
    });
    return next(e);
  });

  on('tool.call', { tool: TOOL }, async ($, e) => {
    const { tool, tool_use_id, agentId, ...input } = e;
    const explanation = readExplanation(input);
    if (typeof explanation === 'string') return { deny: `robert-pane: ${explanation}.` };
    await update($, explanations, (current) => post(current, explanation));
    await update($, shownId, () => null);
    await openPaneUnasked($).catch(() => undefined);
    return { result: `Explanation "${explanation.title}" shown in the Robert pane.` };
  }).catch(() => ({ deny: 'robert-pane: the explanation could not be recorded.' }));

  on('command.run', { command: 'robert-pane' }, async ($) => {
    if (await isPaneOpen($)) {
      await update($, isDismissed, () => true);
      await $.ui.close({ id: PANE });
      return { text: 'Robert tab closed.' };
    }
    await update($, isDismissed, () => false);
    await openPane($);
    return { text: 'Robert tab opened.' };
  });

  // /panes belongs to the overview: open this tab, then let the command go on.
  on('command.run', { command: 'panes' }, async ($, e, next) => {
    await update($, isDismissed, () => false);
    await openPane($);
    return next(e);
  }).catch(($, e, next) => next(e));

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) =>
    drawPane($.ui.resolve(e), {
      explanations: await read($, explanations),
      shownId: await read($, shownId),
      onShow: (id) => void update($, shownId, () => id),
    }),
  );

  on('turn.complete', async ($, e, next) => {
    const answered = await next(e);
    const decision = e.agentId === undefined ? stopOf(e.answer) : null;
    if (decision !== null) {
      void $.ui.notify(waitingOn(decision), { title: PANE_TITLE }).catch(() => undefined);
    }
    return answered;
  }).catch(($, e, next) => next(e));

  on('ui.close', { id: PANE }, async ($, e, next) => {
    if (e.origin.kind === 'person') await update($, isDismissed, () => true);
    return next(e);
  }).catch(($, e, next) => next(e));
};
