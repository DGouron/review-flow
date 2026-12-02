import type { GateLight, GateLights, GateSite, ManualCheck } from '../types';
import { MANUAL_CHECKS, SITES, siteLight } from './gates';
import type { Gate } from './gates';

const SITE_LABELS: Record<GateSite, string> = {
  edit: 'Edit',
  commit: 'Commit',
  push: 'Push',
  agent: 'Agent',
};

export function glyph(light: GateLight): string {
  if (light === 'pass') return '✓';
  if (light === 'fail') return '✗';
  return '–';
}

export function duration(milliseconds: number): string {
  const seconds = Math.round(milliseconds / 1000);
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m${String(seconds % 60).padStart(2, '0')}s`;
}

export function statusLine(lights: GateLights): string {
  const sites = SITES.map((site) => `${site} ${glyph(siteLight(lights, site))}`);
  const checks = MANUAL_CHECKS.map((check) => `${check} ${glyph(lights[check])}`);
  return ['gates', ...sites, ...checks].join(' · ');
}

export type SiteRun = {
  site: GateSite;
  readings: readonly { gate: Gate; light: GateLight }[];
  isDenied: boolean;
  tookMs: number;
};

/** Every verdict but a clean edit, which happens too often to deserve a toast. */
export function siteToast({ site, readings, isDenied, tookMs }: SiteRun): string | null {
  const label = SITE_LABELS[site];
  const took = duration(tookMs);
  const named = (light: GateLight) =>
    readings.filter((reading) => reading.light === light).map((reading) => reading.gate.name);
  if (isDenied) {
    const failed = named('fail');
    if (failed.length === 0) return `${label} blocked by another hook in ${took}`;
    return `${label} gate blocked in ${took} — ${failed.join(', ')}`;
  }
  if (named('unknown').length > 0) return `${label} let through in ${took} — a gate ran out its timeout`;
  if (site === 'edit') return null;
  return `${label} gates passed in ${took}`;
}

export function manualToast(checks: readonly ManualCheck[], isFailed: boolean, tookMs: number): string {
  const ran = checks.map((check) => `yarn ${check}`).join(', ');
  return `${ran} ${isFailed ? 'failed' : 'passed'} in ${duration(tookMs)}`;
}
