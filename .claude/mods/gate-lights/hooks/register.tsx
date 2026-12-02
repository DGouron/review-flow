import { atom, update } from 'claude-code';
import type { EngineInterface, Register } from 'claude-code';

import type { GateLights } from '../types';
import { gatesAt, lightOf, manualChecksOf, manualLight, NO_LIGHTS, sitesOf } from './gates';
import { manualToast, siteToast, statusLine } from './present';

const lights = atom({ plugin: 'gate-lights', key: 'lights' } as const, NO_LIGHTS);

async function showLights($: EngineInterface, change: (current: GateLights) => GateLights) {
  const shown = await update($, lights, change);
  $.ui.status(statusLine(shown));
}

// The settings hooks beneath `next(e)` are the gates: read their settled verdict, never alter it.
export const register: Register = (on) => {
  on('classic.PreToolUse', { tool: ['Write', 'Edit', 'Bash', 'Agent'] }, async ($, e, next) => {
    const startedAt = await $.clock.now();
    const verdict = await next(e);
    const sites = sitesOf(e.tool, e.tool === 'Bash' ? e.command : '');
    if (sites.length === 0) return verdict;
    const tookMs = (await $.clock.now()) - startedAt;
    for (const site of sites) {
      const readings = gatesAt(site).map((gate) => ({
        gate,
        light: lightOf(gate, verdict.deny, tookMs),
      }));
      await showLights($, (current) => ({
        ...current,
        ...Object.fromEntries(readings.map(({ gate, light }) => [gate.name, light])),
      }));
      const toast = siteToast({ site, readings, isDenied: verdict.deny !== undefined, tookMs });
      if (toast !== null) $.ui.toast(toast);
    }
    return verdict;
  }).catch(($, e, next) => next(e));

  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    const checks = manualChecksOf(e.command);
    if (checks.length === 0 || e.run_in_background === true) return next(e);
    const startedAt = await $.clock.now();
    const ran = await next(e);
    if (ran.deny !== undefined) return ran;
    const tookMs = (await $.clock.now()) - startedAt;
    const isFailed = ran.isError === true;
    const light = manualLight(checks, isFailed);
    await showLights($, (current) => ({
      ...current,
      ...Object.fromEntries(checks.map((check) => [check, light])),
    }));
    $.ui.toast(manualToast(checks, isFailed, tookMs));
    return ran;
  }).catch(($, e, next) => next(e));
};
