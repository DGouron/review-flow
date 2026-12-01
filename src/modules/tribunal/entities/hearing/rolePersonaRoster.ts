import {
  REVIEW_ROLES,
  type ReviewRole,
} from '@/modules/claude-invocation/entities/roleSession/reviewRole.js';
import {
  DEFAULT_AI_PROVIDER,
  getAiProviderDescriptor,
  isAiProviderId,
} from '@/modules/shared-kernel/entities/aiProvider/aiProvider.js';
import type { TribunalRolePersona } from '@/modules/tribunal/entities/hearing/hearing.schema.js';

export type RolePersonaOverride = {
  displayName?: string;
  portraitPreset?: ReviewRole;
  accentColor?: string;
  voiceTaglineFr?: string;
  voiceTaglineEn?: string;
};

export type ProjectPersonaOverrides = Partial<Record<ReviewRole, RolePersonaOverride>>;

export const DEFAULT_ROLE_PERSONAS: Record<ReviewRole, TribunalRolePersona> = {
  greffe: {
    role: 'greffe',
    displayName: 'Dave',
    portraitPreset: 'greffe',
    accentColor: '#f4a93d',
    titleFr: 'Le Greffier',
    titleEn: 'The Clerk',
    voiceTaglineFr: 'Méthodique · Chrono & procédure',
    voiceTaglineEn: 'Methodical · Clock & docket',
    badgeFr: 'Greffe',
    badgeEn: 'Clerk',
    toolPermissions: 'Session · Launch · Await · SendMessage',
  },
  'lot:bugs': {
    role: 'lot:bugs',
    displayName: 'Sentinel',
    portraitPreset: 'lot:bugs',
    accentColor: '#f87171',
    titleFr: 'Lot Bugs & Sécurité',
    titleEn: 'Bugs & Security Lot',
    voiceTaglineFr: 'Chirurgical · Zéro angle mort',
    voiceTaglineEn: 'Surgical · Zero blind spots',
    badgeFr: 'Bugs & Sec',
    badgeEn: 'Bugs & Sec',
    toolPermissions: 'Read · Glob · Grep · SendMessage',
  },
  'lot:architecture': {
    role: 'lot:architecture',
    displayName: 'Ada',
    portraitPreset: 'lot:architecture',
    accentColor: '#38bdf8',
    titleFr: 'Lot Architecture',
    titleEn: 'Architecture Lot',
    voiceTaglineFr: 'Rigoureuse · Frontières & DIP',
    voiceTaglineEn: 'Principled · Boundaries & DIP',
    badgeFr: 'Archi',
    badgeEn: 'Archi',
    toolPermissions: 'Read · Glob · Grep · SendMessage',
  },
  'lot:lisibilite': {
    role: 'lot:lisibilite',
    displayName: 'Plume',
    portraitPreset: 'lot:lisibilite',
    accentColor: '#34d399',
    titleFr: 'Lot Lisibilité',
    titleEn: 'Readability Lot',
    voiceTaglineFr: 'Concis · Clarté & nommage',
    voiceTaglineEn: 'Concise · Clarity & naming',
    badgeFr: 'Clean Code',
    badgeEn: 'Clean Code',
    toolPermissions: 'Read · Glob · Grep · SendMessage',
  },
  'lot:tests': {
    role: 'lot:tests',
    displayName: 'Proof',
    portraitPreset: 'lot:tests',
    accentColor: '#a3e635',
    titleFr: 'Lot Tests',
    titleEn: 'Tests Lot',
    voiceTaglineFr: 'Empirique · Preuves réelles',
    voiceTaglineEn: 'Empirical · Behavioral proof',
    badgeFr: 'Tests',
    badgeEn: 'Tests',
    toolPermissions: 'Read · Glob · Grep · SendMessage',
  },
  contradiction: {
    role: 'contradiction',
    displayName: 'Zaz',
    portraitPreset: 'contradiction',
    accentColor: '#c084fc',
    titleFr: 'La Contradictrice',
    titleEn: 'The Challenger',
    voiceTaglineFr: 'Cash · Anti-bruit & YAGNI',
    voiceTaglineEn: 'Blunt · Anti-noise & YAGNI',
    badgeFr: 'Contradiction',
    badgeEn: 'Cross-Exam',
    toolPermissions: 'Read · Glob · Grep · SendMessage',
  },
  arbitre: {
    role: 'arbitre',
    displayName: 'Solon',
    portraitPreset: 'arbitre',
    accentColor: '#fde68a',
    titleFr: "L'Arbitre",
    titleEn: 'The Arbiter',
    voiceTaglineFr: 'Souverain · Verdict clair',
    voiceTaglineEn: 'Sovereign · Clear verdict',
    badgeFr: 'Arbitre',
    badgeEn: 'Arbiter',
    toolPermissions: 'Read · Glob · Grep · Verdict',
  },
};

export function resolveRolePersonaRoster(
  overrides: ProjectPersonaOverrides = {},
): TribunalRolePersona[] {
  return REVIEW_ROLES.map((role) => {
    const base = DEFAULT_ROLE_PERSONAS[role];
    const custom = overrides[role];
    if (!custom) return { ...base };
    return {
      ...base,
      displayName: custom.displayName?.trim() || base.displayName,
      portraitPreset: custom.portraitPreset ?? base.portraitPreset,
      accentColor: custom.accentColor?.trim() || base.accentColor,
      voiceTaglineFr: custom.voiceTaglineFr?.trim() || base.voiceTaglineFr,
      voiceTaglineEn: custom.voiceTaglineEn?.trim() || base.voiceTaglineEn,
    };
  });
}

export function resolveProviderDisplayName(rawProvider: string | null | undefined): string {
  if (isAiProviderId(rawProvider)) {
    return getAiProviderDescriptor(rawProvider).displayName;
  }
  const trimmed = rawProvider?.trim() ?? '';
  if (trimmed.length > 0 && !/claude/i.test(trimmed)) {
    return trimmed;
  }
  return getAiProviderDescriptor(DEFAULT_AI_PROVIDER).displayName;
}
