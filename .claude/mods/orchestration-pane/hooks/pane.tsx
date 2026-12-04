import type { Elements, RenderElement, ThemeKey } from 'claude-code';

import type { Board, LotRow, MergeRow, PullStanding } from './board';

type Tags = Pick<Elements['terminal'], 'Box' | 'Text' | 'Button' | 'Link'>;

export type PaneReading = {
  heading: string;
  summary: string;
  board: Board;
  /** What keeps the pull requests from being read, with how old the ones shown are; null when `gh` answered. */
  ghProblem: string | null;
};

/** What the person can press: each control only drafts a prompt (claude-mods.md); links are opened by the surface. */
export type PaneControls = {
  onAskBeforeMerge: (row: MergeRow) => void;
};

export const EMPTY_LINES = [
  'No orchestration followed in this session.',
  'Type /orchestration <plan>: a spec number (244) or a path in docs/plans/.',
] as const;

export const NOTHING_TO_MERGE = 'Nothing waits for a merge.';

export const askKey = (pull: number) => `ask-${pull}`;

const STANDING_LOOKS: Record<PullStanding, { label: string; color: ThemeKey }> = {
  mergeable: { label: 'open · mergeable', color: 'success' },
  conflicts: { label: 'open · conflicts', color: 'error' },
  checking: { label: 'open · mergeability unknown', color: 'warning' },
  draft: { label: 'draft', color: 'inactive' },
  merged: { label: 'merged', color: 'merged' },
  closed: { label: 'closed', color: 'inactive' },
};

export function drawEmpty({ Box, Text }: Tags): RenderElement {
  return (
    <Box flexDirection="column">
      {EMPTY_LINES.map((line) => (
        <Text dimColor wrap="wrap">
          {line}
        </Text>
      ))}
    </Box>
  );
}

function drawMergeRow(tags: Tags, row: MergeRow, position: number, controls: PaneControls): RenderElement {
  const { Box, Text, Button, Link } = tags;
  const onto = row.parent === null ? `into ${row.pull.baseRefName}` : `after #${row.parent.number}`;
  return (
    <Box key={`merge-${row.pull.number}`} flexDirection="row" gap={1}>
      <Text wrap="truncate-end">
        {`${position}. `}
        <Link href={row.pull.url} label={`#${row.pull.number}`} />
        {` ${row.lot.spec} ${row.lot.name} `}
        <Text dimColor>{onto}</Text>
      </Text>
      <Button key={askKey(row.pull.number)} label="ask" plain onPress={() => controls.onAskBeforeMerge(row)} />
    </Box>
  );
}

function drawToMerge(tags: Tags, board: Board, controls: PaneControls): RenderElement {
  const { Box, Text } = tags;
  return (
    <Box key="to-merge" flexDirection="column" marginTop={1} marginBottom={1}>
      <Text bold>{`TO MERGE ${board.toMerge.length}`}</Text>
      {board.toMerge.length === 0 ? (
        <Text dimColor>{NOTHING_TO_MERGE}</Text>
      ) : (
        board.toMerge.map((row, index) => drawMergeRow(tags, row, index + 1, controls))
      )}
    </Box>
  );
}

function drawPullOf(tags: Tags, row: LotRow): RenderElement {
  const { Text, Link } = tags;
  if (row.pull === null || row.standing === null) {
    return <Text dimColor wrap="truncate-end">{`*/${row.lot.spec}-* · no pull request`}</Text>;
  }
  const look = STANDING_LOOKS[row.standing];
  return (
    <Text wrap="truncate-end">
      <Text dimColor>{`${row.pull.headRefName} · `}</Text>
      <Link href={row.pull.url} label={`#${row.pull.number}`} />
      {' '}
      <Text color={look.color}>{look.label}</Text>
    </Text>
  );
}

function drawLots(tags: Tags, board: Board): RenderElement {
  const { Box, Text } = tags;
  return (
    <Box key="lots" flexDirection="column">
      <Text bold>{`LOTS ${board.rows.length}`}</Text>
      {board.rows.map((row) => (
        <Box key={`lot-${row.lot.spec}`} flexDirection="column">
          <Text wrap="truncate-end">
            <Text dimColor>{`wave ${row.lot.wave} · `}</Text>
            {`${row.lot.spec} ${row.lot.name}`}
            <Text dimColor>{` · on ${row.lot.baseBranch}`}</Text>
          </Text>
          {drawPullOf(tags, row)}
        </Box>
      ))}
    </Box>
  );
}

export function drawPane(tags: Tags, reading: PaneReading, controls: PaneControls): RenderElement {
  const { Box, Text } = tags;
  return (
    <Box flexDirection="column">
      <Text key="heading" bold color="claude" wrap="truncate-end">
        {reading.heading}
      </Text>
      <Text key="summary" dimColor wrap="truncate-end">
        {reading.summary}
      </Text>
      {reading.ghProblem !== null && (
        <Text key="gh-problem" color="warning" wrap="wrap">
          {reading.ghProblem}
        </Text>
      )}
      {drawToMerge(tags, reading.board, controls)}
      {drawLots(tags, reading.board)}
    </Box>
  );
}
