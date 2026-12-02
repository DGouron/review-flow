import type { RobertEvent, RobertMood, RobertSpeech, TddCycle, TddPhase } from '../types';
import { ROBERT_LINES } from './robertLines';

export const QUIET_ROBERT: RobertSpeech = {
  event: null,
  line: null,
  eventCount: 0,
  longPhaseSaidAt: null,
};

const MOOD_BY_PHASE: Record<TddPhase, RobertMood> = {
  RED: 'focused',
  'SUPER GREEN': 'relieved',
  REFINING: 'thoughtful',
  DISCOVERY: 'proud',
  IDLE: 'dozing',
};

const MINUTE = 60_000;

const LONG_PHASE_MILLISECONDS: Record<TddPhase, number> = {
  RED: 5 * MINUTE,
  'SUPER GREEN': 10 * MINUTE,
  REFINING: 10 * MINUTE,
  DISCOVERY: 5 * MINUTE,
  IDLE: Number.POSITIVE_INFINITY,
};

export function moodOf(cycle: TddCycle, runsInFlight = 0): RobertMood {
  if (runsInFlight > 0) return 'reading';
  if (cycle.mismatch !== null) return 'frowning';
  return cycle.phase === null ? 'dozing' : MOOD_BY_PHASE[cycle.phase];
}

export function speak(robert: RobertSpeech, event: RobertEvent): RobertSpeech {
  const lines = ROBERT_LINES[event];
  const line = lines[robert.eventCount % lines.length] ?? null;
  return { ...robert, event, line, eventCount: robert.eventCount + 1 };
}

export function isLongInPhase(cycle: TddCycle, robert: RobertSpeech, now: number): boolean {
  if (cycle.phase === null || cycle.phaseStartedAt === null) return false;
  if (robert.longPhaseSaidAt === cycle.phaseStartedAt) return false;
  return now - cycle.phaseStartedAt > LONG_PHASE_MILLISECONDS[cycle.phase];
}

type Expression = { brows: string; eyes: readonly [string, string]; mouth: string };

const EXPRESSIONS: Record<RobertMood, Expression> = {
  focused: { brows: ' ▁▁ ▁▁ ', eyes: ['●', '●'], mouth: ' ─── ' },
  relieved: { brows: '       ', eyes: ['^', '^'], mouth: ' ╰─╯ ' },
  thoughtful: { brows: ' ▁▁    ', eyes: ['•', '◦'], mouth: '  ~  ' },
  proud: { brows: '       ', eyes: ['◠', '◠'], mouth: ' ╰▽╯ ' },
  frowning: { brows: ' ╲   ╱ ', eyes: ['●', '●'], mouth: ' ╭─╮ ' },
  dozing: { brows: '       ', eyes: ['─', '─'], mouth: '  o  ' },
  reading: { brows: '(○)─(○)', eyes: ['•', '•'], mouth: ' ─── ' },
};

const SNORE = ['    ', 'z   ', 'zZ  ', 'zZz '] as const;
const BLINK_EVERY = 8;

export function faceOf(mood: RobertMood, frame: number): string[] {
  const { brows, eyes, mouth } = EXPRESSIONS[mood];
  const isBlinking = frame % BLINK_EVERY === BLINK_EVERY - 1;
  const [left, right] = isBlinking ? ['─', '─'] : eyes;
  const aside = mood === 'dozing' ? SNORE[frame % SNORE.length] : '    ';
  return [
    `╭───────╮${aside}`,
    `│${brows}│    `,
    mood === 'reading' ? `│ ${left}   ${right} │    ` : `│(${left})─(${right})│    `,
    `│ ${mouth} │    `,
    '╰▒▒▒▒▒▒▒╯    ',
  ];
}
