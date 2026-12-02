import { describe, it, expect } from 'vitest';

import { STEP_IDS } from '@/modules/setup-wizard/entities/stepId/stepId.schema.js';
import { wizardStreamEventGuard } from '@/modules/setup-wizard/entities/wizardStreamEvent/wizardStreamEvent.guard.js';
import {
  WizardDoneEventBuilder,
  WizardResumeEventBuilder,
  WizardStepCompletedEventBuilder,
  WizardStepStartedEventBuilder,
} from '@/tests/builders/wizardStreamEvent.builder.js';
import { StubSetupProcessGateway } from '@/tests/stubs/setupProcess.stub.js';

function collectEmittedLines(): string[] {
  const gateway = new StubSetupProcessGateway();
  const lines: string[] = [];
  const handle = gateway.spawn();
  handle.onLine((line) => lines.push(line));

  for (const stepId of STEP_IDS) {
    gateway.emitLine(new WizardStepStartedEventBuilder().withStep(stepId).build());
    gateway.emitLine(
      new WizardStepCompletedEventBuilder().withStep(stepId).withStatus('succeeded').build(),
    );
  }
  gateway.emitLine(
    new WizardResumeEventBuilder()
      .withResumeAt('add-project')
      .withPosition(5)
      .withTotal(10)
      .build(),
  );
  gateway.emitLine(new WizardDoneEventBuilder().build());
  gateway.exit(0);

  return lines;
}

// The dashboard side (10 rows, banners never an 11th row) is covered by
// src/tests/acceptance/frontend/245-frontend-setup-wizard.acceptance.test.ts.
describe('Setup Wizard Dashboard — Jarvis HUD (acceptance, Iteration A)', () => {
  describe('the SSE boundary forwards every event the CLI emits', () => {
    it('keeps the 10 step lifecycles, the resume and the done events', () => {
      const parsedLines = collectEmittedLines().map((line) => JSON.parse(line));

      const { valid } = wizardStreamEventGuard.filterCollection(parsedLines);

      expect(valid).toHaveLength(STEP_IDS.length * 2 + 2);
    });
  });

  describe('the SSE boundary tolerates malformed subprocess output', () => {
    it('skips lines that are not valid wizard events', () => {
      const malformed = wizardStreamEventGuard.safeParse({
        step: 'not-a-real-step',
        status: 'weird',
      });

      expect(malformed.success).toBe(false);
    });
  });
});
