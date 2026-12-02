import type { AgentDefinition } from '@/modules/review-execution/entities/progress/agentDefinition.type.js';
import {
  DEFAULT_BACK_AGENTS,
  DEFAULT_FRONT_AGENTS,
  DEFAULT_FULLSTACK_AGENTS,
} from '@/modules/review-execution/entities/progress/agentDefinition.type.js';
import type { Preset } from '@/modules/setup-wizard/entities/projectContext/projectContext.schema.js';

// Reuses the same agent catalog the review engine falls back to
// (see getProjectAgentsOrFocusDefaults / DEFAULT_AGENTS) so a project
// configured through this wizard ends up with an agent list the engine
// actually recognizes, pipeline stages ('threads', 'report') included.
const PRESET_AGENTS: Record<Preset, AgentDefinition[]> = {
  backend: DEFAULT_BACK_AGENTS,
  frontend: DEFAULT_FRONT_AGENTS,
  fullstack: DEFAULT_FULLSTACK_AGENTS,
  basic: [
    { name: 'analysis', displayName: 'Analyse' },
    { name: 'report', displayName: 'Rapport' },
  ],
  custom: [],
};

// Pipeline-internal stages, appended automatically to a custom selection —
// not meaningful as a user-pickable "review dimension".
const PIPELINE_AGENTS: AgentDefinition[] = [
  { name: 'threads', displayName: 'Threads' },
  { name: 'report', displayName: 'Rapport' },
];

function dedupByName(agents: AgentDefinition[]): AgentDefinition[] {
  const byName = new Map(agents.map((agent) => [agent.name, agent]));
  return [...byName.values()];
}

const FULL_CATALOG: AgentDefinition[] = dedupByName([
  ...DEFAULT_BACK_AGENTS,
  ...DEFAULT_FRONT_AGENTS,
]).filter((agent) => !PIPELINE_AGENTS.some((pipeline) => pipeline.name === agent.name));

const TRIBUNAL_AGENTS: AgentDefinition[] = [
  { name: 'lot-bugs', displayName: 'Lot bugs' },
  { name: 'lot-architecture', displayName: 'Lot architecture' },
  { name: 'lot-lisibilite', displayName: 'Lot lisibilité' },
  { name: 'lot-tests', displayName: 'Lot tests' },
  { name: 'contradiction', displayName: 'Contradiction' },
  { name: 'arbitre', displayName: 'Arbitre' },
  { name: 'report', displayName: 'Rapport' },
];

export function getTribunalAgents(): AgentDefinition[] {
  return [...TRIBUNAL_AGENTS];
}

export function getAgentsForPreset(preset: Preset): AgentDefinition[] {
  return [...PRESET_AGENTS[preset]];
}

export function getFullAgentCatalog(): AgentDefinition[] {
  return [...FULL_CATALOG];
}

export function buildCustomAgents(selectedNames: string[]): AgentDefinition[] {
  const catalogByName = new Map(FULL_CATALOG.map((agent) => [agent.name, agent]));
  const selected = selectedNames
    .map((name) => catalogByName.get(name))
    .filter((agent): agent is AgentDefinition => Boolean(agent));
  return dedupByName([...selected, ...PIPELINE_AGENTS]);
}
