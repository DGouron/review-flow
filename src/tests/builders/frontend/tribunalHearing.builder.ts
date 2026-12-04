import type {
  HearingEvent,
  TribunalHearing,
  TribunalPersona,
  TribunalRole,
  TribunalRoleSnapshot,
  TribunalRoleStatus,
} from '@/frontend/modules/tribunal/entities/tribunalHearing.js';
import type { Mutable } from '@/tests/builders/entityBuilder.js';
import { EntityBuilder } from '@/tests/builders/entityBuilder.js';
import { HearingEventBuilder } from '@/tests/builders/frontend/hearingEvent.builder.js';

function persona(
  role: TribunalRole,
  identity: Pick<
    TribunalPersona,
    'displayName' | 'accentColor' | 'titleFr' | 'badgeFr' | 'badgeEn'
  >,
): TribunalPersona {
  return {
    role,
    portraitPreset: role,
    voiceTaglineFr: `${identity.displayName} · tagline`,
    toolPermissions: 'Read · Glob · Grep · SendMessage',
    ...identity,
  };
}

const DEFAULT_PERSONAS: readonly TribunalPersona[] = [
  persona('greffe', {
    displayName: 'Dave',
    accentColor: '#f4a93d',
    titleFr: 'Le Greffier',
    badgeFr: 'Greffe',
    badgeEn: 'Clerk',
  }),
  persona('lot:bugs', {
    displayName: 'Sentinel',
    accentColor: '#f87171',
    titleFr: 'Lot Bugs & Sécurité',
    badgeFr: 'Bugs & Sec',
    badgeEn: 'Bugs & Sec',
  }),
  persona('lot:architecture', {
    displayName: 'Ada',
    accentColor: '#38bdf8',
    titleFr: 'Lot Architecture',
    badgeFr: 'Archi',
    badgeEn: 'Archi',
  }),
  persona('lot:lisibilite', {
    displayName: 'Plume',
    accentColor: '#34d399',
    titleFr: 'Lot Lisibilité',
    badgeFr: 'Clean Code',
    badgeEn: 'Clean Code',
  }),
  persona('lot:tests', {
    displayName: 'Proof',
    accentColor: '#a3e635',
    titleFr: 'Lot Tests',
    badgeFr: 'Tests',
    badgeEn: 'Tests',
  }),
  persona('contradiction', {
    displayName: 'Zaz',
    accentColor: '#c084fc',
    titleFr: 'La Contradictrice',
    badgeFr: 'Contradiction',
    badgeEn: 'Cross-Exam',
  }),
  persona('arbitre', {
    displayName: 'Solon',
    accentColor: '#fde68a',
    titleFr: "L'Arbitre",
    badgeFr: 'Arbitre',
    badgeEn: 'Arbiter',
  }),
];

function defaultStatusOf(role: TribunalRole): TribunalRoleStatus {
  if (role === 'greffe') return 'done';
  return role.startsWith('lot:') ? 'running' : 'idle';
}

/** A live orchestrated hearing of GitLab `!4918`: seven roles, the clerk's dispatch then a blocker. */
export class TribunalHearingBuilder extends EntityBuilder<
  Mutable<TribunalHearing>,
  TribunalHearing
> {
  constructor() {
    super({
      jobId: 'gitlab:acme/app:4918',
      mergeRequestNumber: 4918,
      platform: 'gitlab',
      projectPath: 'acme/app',
      title: 'feat(checkout): resilient retry',
      sourceBranch: 'feat/retry',
      targetBranch: 'master',
      isLive: true,
      activePhase: 'audit',
      providerLabel: 'Google Gemini',
      startedAt: '2026-11-30T12:00:00Z',
      roles: DEFAULT_PERSONAS.map(
        (entry): TribunalRoleSnapshot => ({
          role: entry.role,
          persona: entry,
          status: defaultStatusOf(entry.role),
          providerLabel: 'Google Gemini',
          modelLabel: 'gemini-2.5-pro',
          durationMilliseconds: 30_000,
          totalTokens: 5_000,
          costUsd: 0.02,
        }),
      ),
      events: [
        new HearingEventBuilder().build(),
        new HearingEventBuilder()
          .withId('evt-2')
          .at('2026-11-30T12:02:05Z')
          .inPhase('audit')
          .from('lot:bugs')
          .to(['greffe'])
          .taggedAs('BLOCKER')
          .saying('Payload sans garde-fou.')
          .build(),
      ],
    });
  }

  withJobId(jobId: string): this {
    this.props.jobId = jobId;
    return this;
  }

  withMergeRequestNumber(mergeRequestNumber: number): this {
    this.props.mergeRequestNumber = mergeRequestNumber;
    return this;
  }

  onGithub(): this {
    this.props.platform = 'github';
    return this;
  }

  closed(): this {
    this.props.isLive = false;
    return this;
  }

  withoutBranches(): this {
    this.props.sourceBranch = null;
    this.props.targetBranch = null;
    return this;
  }

  withEvents(events: readonly HearingEvent[]): this {
    this.props.events = structuredClone([...events]);
    return this;
  }

  withNoEvents(): this {
    this.props.events = [];
    return this;
  }

  withNoRoles(): this {
    this.props.roles = [];
    return this;
  }

  withRoleStatus(role: TribunalRole, status: TribunalRoleStatus): this {
    this.props.roles = this.props.roles.map((entry) =>
      entry.role === role ? { ...entry, status } : entry,
    );
    return this;
  }

  withRoleDuration(role: TribunalRole, durationMilliseconds: number | null): this {
    this.props.roles = this.props.roles.map((entry) =>
      entry.role === role ? { ...entry, durationMilliseconds } : entry,
    );
    return this;
  }

  build(): TribunalHearing {
    return structuredClone(this.props);
  }
}
