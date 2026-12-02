import type { Elements, RenderElement } from 'claude-code';

import type { RobertSpeech, TddCycle } from '../types';
import {
  ENTRY_GLYPH,
  formatElapsed,
  listProgress,
  mismatchText,
  PHASE_LOOK,
  runSummary,
} from './present';
import { faceOf, moodOf } from './robert';
import { ROBERT_LINES } from './robertLines';
import { sceneOf } from './scene';

export type PaneReading = {
  cycle: TddCycle;
  robert: RobertSpeech;
  frame: number;
  runsInFlight: number;
  now: number;
  bodyColumns: number;
};

type Tags = Pick<Elements['terminal'], 'Box' | 'Text'>;

const NARROW_COLUMNS = 44;
export const TYPING = ['·', '· ·', '· · ·'] as const;

function bubbleOf({ robert, frame, runsInFlight }: PaneReading): string {
  if (runsInFlight > 0) return TYPING[frame % TYPING.length] ?? '·';
  return `“${robert.line ?? ROBERT_LINES.idle[0]}”`;
}

function drawArmedTest({ Box, Text }: Tags, cycle: TddCycle): RenderElement | null {
  if (cycle.test === null) return null;
  return (
    <Box flexDirection="column">
      <Text bold wrap="wrap">{`▶ ${cycle.test}`}</Text>
      {cycle.tpp !== null && <Text dimColor wrap="wrap">{`  TPP          ▸ ${cycle.tpp}`}</Text>}
      {cycle.contradiction !== null && (
        <Text dimColor wrap="wrap">{`  contradicts  ▸ ${cycle.contradiction}`}</Text>
      )}
    </Box>
  );
}

function drawLastRun({ Box, Text }: Tags, cycle: TddCycle, now: number): RenderElement | null {
  if (cycle.lastRun === null) return null;
  return (
    <Box flexDirection="column">
      <Text color={cycle.lastRun.verdict === 'green' ? 'success' : 'error'}>
        {`last run ${runSummary(cycle.lastRun)} · ${formatElapsed(now - cycle.lastRun.at)} ago`}
      </Text>
      {cycle.mismatch !== null && (
        <Text color="warning" bold wrap="wrap">{`⚠ ${mismatchText(cycle.mismatch)}`}</Text>
      )}
    </Box>
  );
}

function drawRobert({ Box, Text }: Tags, reading: PaneReading): RenderElement {
  const mood = moodOf(reading.cycle, reading.runsInFlight);
  const look = PHASE_LOOK[reading.cycle.phase ?? 'IDLE'];
  return (
    <Box flexDirection={reading.bodyColumns < NARROW_COLUMNS ? 'column' : 'row'} gap={1}>
      <Box flexDirection="column">
        {faceOf(mood, reading.frame).map((row) => (
          <Text color={mood === 'frowning' ? 'warning' : 'claude'}>{row}</Text>
        ))}
      </Box>
      <Box flexDirection="column" flexShrink={1}>
        <Text bold>Robert</Text>
        <Box borderStyle="round" borderColor={look.color} paddingX={1}>
          <Text wrap="wrap">{bubbleOf(reading)}</Text>
        </Box>
      </Box>
    </Box>
  );
}

function drawTestList({ Box, Text }: Tags, cycle: TddCycle): RenderElement | null {
  if (cycle.testList.length === 0) return null;
  return (
    <Box flexDirection="column">
      <Text bold>{`Test list  ${listProgress(cycle.testList)}`}</Text>
      {cycle.testList.map((entry) => (
        <Text
          dimColor={entry.state === 'done' || entry.state === 'struck'}
          strikethrough={entry.state === 'struck'}
          bold={entry.state === 'armed'}
          wrap="truncate-end"
        >
          {` ${ENTRY_GLYPH[entry.state]} ${entry.name}`}
        </Text>
      ))}
    </Box>
  );
}

export function drawPane(tags: Tags, reading: PaneReading): RenderElement {
  const { Box, Text } = tags;
  const { cycle, now, frame } = reading;
  const phase = cycle.phase ?? 'IDLE';
  const look = PHASE_LOOK[phase];
  const facts = [
    cycle.cycle === null ? null : `cycle ${cycle.cycle}`,
    cycle.phaseStartedAt === null ? null : formatElapsed(now - cycle.phaseStartedAt),
  ].filter((fact) => fact !== null);
  const scene = sceneOf(phase, frame);

  return (
    <Box flexDirection="column" gap={1}>
      <Box flexDirection="row" gap={1}>
        <Text backgroundColor={look.color} color="inverseText" bold>
          {` ${look.glyph} ${phase} `}
        </Text>
        <Text dimColor>{facts.join(' · ')}</Text>
      </Box>

      {scene.length > 0 && (
        <Box flexDirection="column">
          {scene.map((row) => (
            <Text color={look.color}>{row}</Text>
          ))}
        </Box>
      )}

      {drawArmedTest(tags, cycle)}
      {drawLastRun(tags, cycle, now)}
      {drawRobert(tags, reading)}
      {drawTestList(tags, cycle)}
    </Box>
  );
}
