import type { TddPhase } from '../types';

const ARROW = '──➤';
const FLIGHT = 4;

function aimedArrow(frame: number): string[] {
  const flown = frame % (FLIGHT + 1);
  const gap = ' '.repeat(ARROW.length + FLIGHT);
  return [
    `${gap}╭─╮`,
    `${' '.repeat(flown)}${ARROW}${' '.repeat(FLIGHT - flown)}│◎│`,
    `${gap}╰─╯`,
  ];
}

const SPROUT_STAGES: readonly string[][] = [
  ['       ', '       ', ' ▁▁▁▁▁ '],
  ['       ', '   ╻   ', ' ▁▁┃▁▁ '],
  ['       ', ' ╲ ┃ ╱ ', ' ▁▁┃▁▁ '],
  ['   ✿   ', ' ╲ ┃ ╱ ', ' ▁▁┃▁▁ '],
];

const HAMMER_STROKES: readonly string[][] = [
  ['  ▄▄▄   ', '   ┃    ', ' ▀▀▀▀▀▀ '],
  ['        ', ' ✦▄▄▄✦  ', ' ▀▀┃▀▀▀ '],
];

const NEEDLE_POINTS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'] as const;

function turnedCompass(frame: number): string[] {
  const needle = NEEDLE_POINTS[frame % NEEDLE_POINTS.length];
  return [' ╭─N─╮ ', `W│ ${needle} │E`, ' ╰─S─╯ '];
}

const looped =
  (frames: readonly string[][]) =>
  (frame: number): string[] =>
    frames[frame % frames.length] ?? [];

const SCENES: Record<TddPhase, (frame: number) => string[]> = {
  RED: aimedArrow,
  'SUPER GREEN': looped(SPROUT_STAGES),
  REFINING: looped(HAMMER_STROKES),
  DISCOVERY: turnedCompass,
  IDLE: () => [],
};

export const sceneOf = (phase: TddPhase, frame: number): string[] => SCENES[phase](frame);
