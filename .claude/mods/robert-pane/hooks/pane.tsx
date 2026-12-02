import type { Elements, RenderElement } from 'claude-code';

import type { RobertExplanation } from '../types';

export type PaneReading = {
  explanations: readonly RobertExplanation[];
  shownId: number | null;
  onShow: (id: number) => void;
};

type Tags = Pick<Elements['terminal'], 'Box' | 'Text' | 'Markdown' | 'Button'>;

export const ROBERT_MARK = '📘';

export const EMPTY_LINES = [
  'Nothing on the board yet.',
  'Ask me why the code is shaped the way it is. I will write it here.',
] as const;

export const entryKey = (id: number) => `robert-entry-${id}`;

function shownOf({ explanations, shownId }: PaneReading): RobertExplanation | undefined {
  return explanations.find((explanation) => explanation.id === shownId) ?? explanations[0];
}

function drawEmpty({ Box, Text }: Tags): RenderElement {
  return (
    <Box flexDirection="column" gap={1}>
      <Text bold>{`${ROBERT_MARK} Robert`}</Text>
      <Box flexDirection="column">
        {EMPTY_LINES.map((line) => (
          <Text dimColor wrap="wrap">
            {line}
          </Text>
        ))}
      </Box>
    </Box>
  );
}

export function drawPane(tags: Tags, reading: PaneReading): RenderElement {
  const { Box, Text, Markdown, Button } = tags;
  const shown = shownOf(reading);
  if (shown === undefined) return drawEmpty(tags);
  const others = reading.explanations.filter((explanation) => explanation.id !== shown.id);
  const isLatest = shown.id === reading.explanations[0]?.id;

  return (
    <Box flexDirection="column" gap={1}>
      <Box flexDirection="column">
        <Box flexDirection="row" gap={1}>
          <Text backgroundColor="claude" color="inverseText" bold>{` ${shown.source} `}</Text>
          <Text dimColor>{isLatest ? 'latest' : 'older'}</Text>
        </Box>
        <Text bold wrap="wrap">{`${ROBERT_MARK} ${shown.title}`}</Text>
      </Box>

      <Markdown text={shown.body} />

      {others.length > 0 && (
        <Box flexDirection="column">
          <Text dimColor>Also on the board</Text>
          {others.map((explanation) => (
            <Button
              key={entryKey(explanation.id)}
              label={`▸ ${explanation.source} · ${explanation.title}`}
              plain
              onPress={() => reading.onShow(explanation.id)}
            />
          ))}
        </Box>
      )}
    </Box>
  );
}
