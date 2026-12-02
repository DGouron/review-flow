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

const looped =
  (frames: readonly string[][]) =>
  (frame: number): string[] =>
    frames[frame % frames.length] ?? [];

const SCENES: Record<TddPhase, (frame: number) => string[]> = {
  RED: aimedArrow,
  GREEN: looped(SPROUT_STAGES),
  REFACTOR: looped(HAMMER_STROKES),
  IDLE: () => [],
};

export const sceneOf = (phase: TddPhase, frame: number): string[] => SCENES[phase](frame);
