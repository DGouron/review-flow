import { describe, it, expect } from 'vitest';

import { avatarStateFromEvents, shouldUseAvatar } from '@/dashboard/modules/setupWizardAvatar.js';
import { wizardStreamEventGuard } from '@/modules/setup-wizard/entities/wizardStreamEvent/wizardStreamEvent.guard.js';
import {
  WizardAwaitingInputEventBuilder,
  WizardDoneEventBuilder,
  WizardStepCompletedEventBuilder,
  WizardStepStartedEventBuilder,
  WizardWarningEventBuilder,
} from '@/tests/builders/wizardStreamEvent.builder.js';

function validEventsFrom(lines: string[]): Record<string, unknown>[] {
  const parsed = lines.map((line) => JSON.parse(line));
  return wizardStreamEventGuard.filterCollection(parsed).valid;
}

describe('Setup Wizard wireframe avatar (acceptance, SPEC-188 Phase 1)', () => {
  describe('the avatar state tracks the scripted event stream', () => {
    it('drives the core through idle → working → success → … → celebrating', () => {
      const scriptedStates: string[] = [];

      const timeline: string[][] = [
        [],
        [new WizardStepStartedEventBuilder().withStep('dependencies').build()],
        [
          new WizardStepStartedEventBuilder().withStep('dependencies').build(),
          new WizardStepCompletedEventBuilder()
            .withStep('dependencies')
            .withStatus('succeeded')
            .build(),
        ],
        [
          new WizardStepStartedEventBuilder().withStep('claude-login').build(),
          new WizardStepCompletedEventBuilder()
            .withStep('claude-login')
            .withStatus('skipped')
            .build(),
        ],
        [
          new WizardStepStartedEventBuilder().withStep('pipeline').build(),
          new WizardStepCompletedEventBuilder()
            .withStep('pipeline')
            .withStatus('blocked')
            .withMessage('Aucun remote git')
            .withRemediation('Ajoutez un remote git')
            .build(),
        ],
        [
          new WizardAwaitingInputEventBuilder()
            .withStep('add-project')
            .withKind('choice')
            .withOptions([{ label: 'GitHub', value: 'github' }])
            .build(),
        ],
        [new WizardWarningEventBuilder().withMessage('Daemon already running').build()],
        [new WizardDoneEventBuilder().build()],
      ];

      for (const lines of timeline) {
        scriptedStates.push(avatarStateFromEvents(validEventsFrom(lines)));
      }

      expect(scriptedStates).toEqual([
        'idle',
        'working',
        'success',
        'success',
        'error',
        'listening',
        'working',
        'celebrating',
      ]);
    });

    it('keeps the blocked remediation message available verbatim for the error state', () => {
      const events = validEventsFrom([
        new WizardStepCompletedEventBuilder()
          .withStep('pipeline')
          .withStatus('blocked')
          .withMessage('Aucun remote git')
          .withRemediation('Ajoutez un remote git puis relancez')
          .build(),
      ]);

      expect(avatarStateFromEvents(events)).toBe('error');
      const blocked = events.find((event) => event.status === 'blocked');
      expect(blocked?.remediation).toBe('Ajoutez un remote git puis relancez');
    });
  });

  describe('the avatar is only used when canvas is available and motion is allowed', () => {
    it('uses the avatar when canvas is supported and reduced motion is off', () => {
      expect(shouldUseAvatar({ canvasSupported: true, reducedMotion: false })).toBe(true);
    });

    it('falls back when reduced motion is preferred', () => {
      expect(shouldUseAvatar({ canvasSupported: true, reducedMotion: true })).toBe(false);
    });

    it('falls back when canvas is not supported', () => {
      expect(shouldUseAvatar({ canvasSupported: false, reducedMotion: false })).toBe(false);
    });
  });
});
