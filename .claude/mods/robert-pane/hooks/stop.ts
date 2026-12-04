const STOP_LINE = /^[ \t]*🛑[ \t]*\**[ \t]*STOP\b[ \t]*[—:-]?[ \t]*(.*?)[ \t]*\**[ \t]*$/m;

/** The decision a `🛑 STOP — <decision>` line hands back, `''` when it names none, `null` without one. */
export function stopOf(answer: string): string | null {
  const found = STOP_LINE.exec(answer);
  return found === null ? null : (found[1] ?? '');
}

export const waitingOn = (decision: string) =>
  decision === '' ? 'Robert is waiting on your call.' : `Robert is waiting on your call: ${decision}`;
