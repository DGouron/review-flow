import type { Elements, RenderElement } from 'claude-code';

import type { GitHubLink, OverviewWorkspace, SpecTrail } from '../types';
import { specFiles } from './trail';

export type OverviewReading = {
  workspace: OverviewWorkspace | null;
  ask: string | null;
  skill: string | null;
  spec: SpecTrail | null;
  link: GitHubLink | null;
  bodyColumns: number;
};

type Tags = Pick<Elements['terminal'], 'Box' | 'Text' | 'Link' | 'Button'>;
type DockTags = Pick<Elements['terminal'], 'Box' | 'Button'>;

const RULE = '─';
export const NOT_TRACKED = 'not in the feature tracker';

/** A section title run out into a rule across the pane: `── Now ──────`. */
function ruleOf(title: string, width: number): string {
  const head = `${RULE.repeat(2)} ${title} `;
  return `${head}${RULE.repeat(Math.max(0, width - [...head].length))}`;
}

function drawWorkspace({ Box, Text }: Tags, workspace: OverviewWorkspace | null): RenderElement {
  const place = workspace?.worktree == null ? 'main checkout' : `worktree ${workspace.worktree}`;
  return (
    <Box flexDirection="column">
      <Text bold color="suggestion" wrap="truncate-middle">
        {`⎇  ${workspace?.branch ?? 'outside a git repository'}`}
      </Text>
      <Text dimColor wrap="truncate-end">
        {`${place}  ·  ${workspace?.model ?? '—'}`}
      </Text>
    </Box>
  );
}

function drawSpec({ Box, Text }: Tags, spec: SpecTrail): RenderElement {
  const files = specFiles(spec.slug);
  const fileLine = (label: string, path: string, exists: boolean) => (
    <Text dimColor={!exists} wrap="truncate-middle">
      {`${label.padEnd(7)}${exists ? path : `${path} (none yet)`}`}
    </Text>
  );
  return (
    <Box flexDirection="column">
      <Text wrap="truncate-middle">
        {`spec   ${files.spec} · `}
        <Text bold color={spec.status === null ? undefined : 'success'}>
          {spec.status ?? NOT_TRACKED}
        </Text>
      </Text>
      {fileLine('plan', files.plan, spec.hasPlan)}
      {fileLine('report', files.report, spec.hasReport)}
    </Box>
  );
}

function drawLink({ Text, Link }: Tags, link: GitHubLink): RenderElement {
  const label = `${link.kind === 'pull' ? 'pull request' : 'issue'} #${link.number}`;
  return (
    <Text>
      {'↗ '}
      <Link href={link.url} label={label} />
    </Text>
  );
}

export function drawOverview(tags: Tags, reading: OverviewReading): RenderElement {
  const { Box, Text } = tags;
  const { ask, skill, spec, link, bodyColumns } = reading;
  const isDoing = ask !== null || skill !== null || spec !== null || link !== null;

  return (
    <Box flexDirection="column" gap={1}>
      {drawWorkspace(tags, reading.workspace)}

      {isDoing && (
        <Box flexDirection="column">
          <Text dimColor>{ruleOf('Now', bodyColumns)}</Text>
          {ask !== null && <Text wrap="truncate-end">{`“${ask}”`}</Text>}
          {skill !== null && (
            <Text>
              <Text backgroundColor="suggestion" color="inverseText" bold>
                {` skill ${skill} `}
              </Text>
            </Text>
          )}
          {spec !== null && drawSpec(tags, spec)}
          {link !== null && drawLink(tags, link)}
        </Box>
      )}
    </Box>
  );
}

const DOCK_SHARE = 3;

type Dock = {
  tab: RenderElement;
  overview: RenderElement;
  bodyRows: number;
  isFolded: boolean;
  onFold: () => void;
};

/** The tab keeps two thirds of the pane's rows, clipped there; the overview takes the bottom third. */
export function dockUnder(
  { Box, Button }: DockTags,
  { tab, overview, bodyRows, isFolded, onFold }: Dock,
): RenderElement {
  return (
    <Box flexDirection="column" height={bodyRows}>
      <Box key="tab" flexDirection="column" flexGrow={1} overflow="hidden">
        {tab}
      </Box>
      <Box
        key="overview-dock"
        flexDirection="column"
        height={isFolded ? 1 : Math.floor(bodyRows / DOCK_SHARE)}
        overflow="hidden"
      >
        <Button
          key="overview-fold"
          label={isFolded ? '▸ Overview' : '▾ Overview'}
          plain
          hotkey="o"
          onPress={onFold}
        />
        {!isFolded && overview}
      </Box>
    </Box>
  );
}
