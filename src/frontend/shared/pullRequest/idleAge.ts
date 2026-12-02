/** Idle days after which a tracked pull request is dormant when the project sets no threshold. */
export const DORMANT_AFTER_DAYS = 30;

const MONTH_DAYS = 30;

/** How long a pull request has been idle, as legacy `formatIdleAge` reads it; presenters word it. */
export type IdleAge =
  | { readonly kind: 'today' }
  | { readonly kind: 'yesterday' }
  | { readonly kind: 'days'; readonly count: number }
  | { readonly kind: 'months'; readonly count: number };

export function idleAgeOf(idleDays: number): IdleAge {
  if (idleDays <= 0) return { kind: 'today' };
  if (idleDays === 1) return { kind: 'yesterday' };
  if (idleDays <= DORMANT_AFTER_DAYS) return { kind: 'days', count: idleDays };
  return { kind: 'months', count: Math.max(1, Math.round(idleDays / MONTH_DAYS)) };
}
