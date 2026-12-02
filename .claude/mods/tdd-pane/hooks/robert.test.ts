import { describe, expect, test } from 'claude-code/testing';

import type { RobertEvent, TddCycle } from '../types';
import { INITIAL_CYCLE } from './cycle';
import { faceOf, isLongInPhase, moodOf, QUIET_ROBERT, speak } from './robert';
import { ROBERT_LINES } from './robertLines';

const inPhase = (phase: TddCycle['phase']): TddCycle => ({ ...INITIAL_CYCLE, phase, phaseStartedAt: 0 });

describe("Robert's mood", () => {
  test('follows the phase the model announced', () => {
    expect([
      moodOf(inPhase('RED')),
      moodOf(inPhase('SUPER GREEN')),
      moodOf(inPhase('REFINING')),
      moodOf(inPhase('DISCOVERY')),
      moodOf(inPhase('IDLE')),
      moodOf(INITIAL_CYCLE),
    ]).toEqual(['focused', 'relieved', 'thoughtful', 'proud', 'dozing', 'dozing']);
  });

  test('reads with his glasses up while a run is in flight, whatever the phase', () => {
    expect([moodOf(inPhase('RED'), 1), moodOf(INITIAL_CYCLE, 2), moodOf(inPhase('RED'), 0)]).toEqual([
      'reading',
      'reading',
      'focused',
    ]);
  });

  test('frowns on a phase the last run contradicted, whatever the phase', () => {
    const contradicted: TddCycle = { ...inPhase('RED'), mismatch: { kind: 'red-passes', phase: 'RED' } };
    expect(moodOf(contradicted)).toBe('frowning');
  });
});

describe("Robert's line", () => {
  test('answers the event from its own row of the table', () => {
    const said = speak(QUIET_ROBERT, 'mismatch-red-passes');
    expect(ROBERT_LINES['mismatch-red-passes']).toContain(said.line);
    expect(said.event).toBe('mismatch-red-passes');
  });

  test('rotates by event count, so the same event twice is never said the same way', () => {
    const first = speak(QUIET_ROBERT, 'run-green');
    const second = speak(first, 'run-green');
    expect(second.eventCount).toBe(2);
    expect(second.line).not.toBe(first.line);
  });

  test('is the same line for the same history: no randomness', () => {
    const history: RobertEvent[] = ['phase-red', 'run-red', 'phase-super-green', 'run-green'];
    const replay = () => history.reduce(speak, QUIET_ROBERT).line;
    expect(replay()).toBe(replay());
  });

  test('every line of the table fits a bubble under 80 characters', () => {
    const tooLong = Object.values(ROBERT_LINES)
      .flat()
      .filter((line) => `“${line}”`.length >= 80);
    expect(tooLong).toEqual([]);
  });

  test('the table answers every event with at least three lines', () => {
    const thin = Object.entries(ROBERT_LINES).filter(([, lines]) => lines.length < 3);
    expect(thin).toEqual([]);
  });
});

describe('a long time in a phase', () => {
  test('is noticed past the threshold of the phase', () => {
    expect(isLongInPhase(inPhase('RED'), QUIET_ROBERT, 4 * 60_000)).toBe(false);
    expect(isLongInPhase(inPhase('RED'), QUIET_ROBERT, 6 * 60_000)).toBe(true);
  });

  test('is said once per phase, not on every tick', () => {
    const said = { ...speak(QUIET_ROBERT, 'long-phase'), longPhaseSaidAt: 0 };
    expect(isLongInPhase(inPhase('RED'), said, 9 * 60_000)).toBe(false);
  });

  test('never applies to an idle Robert', () => {
    expect(isLongInPhase(inPhase('IDLE'), QUIET_ROBERT, 60 * 60_000)).toBe(false);
  });
});

describe("Robert's face", () => {
  test('keeps one width on every row, whatever the mood or frame', () => {
    const moods = ['focused', 'relieved', 'thoughtful', 'proud', 'frowning', 'dozing', 'reading'] as const;
    const widths = new Set(
      moods.flatMap((mood) => [0, 1, 7].flatMap((frame) => faceOf(mood, frame).map((row) => [...row].length))),
    );
    expect(widths.size).toBe(1);
  });

  test('blinks on one frame out of eight', () => {
    expect(faceOf('focused', 6).join('\n')).not.toEqual(faceOf('focused', 7).join('\n'));
    expect(faceOf('focused', 6)).toEqual(faceOf('focused', 0));
  });

  test('snores while dozing', () => {
    expect(faceOf('dozing', 2).join('')).toMatch(/z/i);
  });

  test('raises his glasses onto his forehead to read, his eyes bare below', () => {
    const [, forehead, eyes] = faceOf('reading', 0);
    expect(forehead).toMatch(/\(○\)─\(○\)/);
    expect(eyes).not.toMatch(/[()]/);
    expect(faceOf('focused', 0)[1]).not.toMatch(/\(/);
  });
});
