import { EntityBuilder } from '@/tests/builders/entityBuilder.js';

type PersistedStepOutcome = {
  status: 'succeeded' | 'skipped' | 'blocked' | 'warning';
  message?: string | null;
  remediation?: string | null;
};

type SetupStatePayload = {
  state: {
    version: 1;
    startedAt: string;
    updatedAt: string;
    steps: Record<string, PersistedStepOutcome>;
  } | null;
  corrupted: boolean;
};

/** The `/api/setup/state` body as the server sends it (`setupWizard.routes.ts`). */
export class SetupStatePayloadBuilder extends EntityBuilder<SetupStatePayload, SetupStatePayload> {
  constructor() {
    super({
      state: {
        version: 1,
        startedAt: '2026-12-02T10:00:00.000Z',
        updatedAt: '2026-12-02T10:02:00.000Z',
        steps: { dependencies: { status: 'succeeded', message: 'Dépendances présentes' } },
      },
      corrupted: false,
    });
  }

  withStepOutcome(step: string, outcome: PersistedStepOutcome): this {
    if (this.props.state) this.props.state.steps[step] = outcome;
    return this;
  }

  withoutState(): this {
    this.props.state = null;
    return this;
  }

  build(): SetupStatePayload {
    return structuredClone(this.props);
  }
}
