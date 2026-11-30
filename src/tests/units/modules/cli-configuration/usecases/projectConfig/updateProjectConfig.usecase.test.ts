import { describe, expect, it } from 'vitest';

import type { ProjectConfig } from '@/config/projectConfig.js';
import { UpdateProjectConfigUseCase } from '@/modules/cli-configuration/usecases/projectConfig/updateProjectConfig.usecase.js';
import { StubProjectConfigGateway } from '@/tests/stubs/projectConfigGateway.stub.js';

function base(overrides: Partial<ProjectConfig> = {}): ProjectConfig {
  return {
    github: false,
    gitlab: true,
    defaultModel: 'sonnet',
    reviewSkill: 'review-front',
    reviewFollowupSkill: 'review-followup',
    language: 'fr',
    retentionDays: 14,
    ...overrides,
  };
}

describe('UpdateProjectConfigUseCase', () => {
  it('merges only whitelisted fields (language, defaultModel, reviewSkill, reviewFollowupSkill, externalLink)', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set(
      '/repo/A',
      base({
        language: 'fr',
        agents: [{ name: 'security', displayName: 'Security' }],
        routingPolicy: { haikuMaxLines: 50, sonnetMaxLines: 500 },
        retentionDays: 30,
      }),
    );
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { language: 'en' } });

    expect(result.status).toBe('success');
    if (result.status === 'success') {
      expect(result.config.language).toBe('en');
      expect(result.config.agents).toEqual([{ name: 'security', displayName: 'Security' }]);
      expect(result.config.routingPolicy).toEqual({ haikuMaxLines: 50, sonnetMaxLines: 500 });
      expect(result.config.retentionDays).toBe(30);
    }
  });

  it('ignores non-whitelisted fields in the patch payload silently', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    usecase.execute({
      path: '/repo/A',
      patch: {
        language: 'en',
        agents: [{ name: 'evil', displayName: 'Evil' }],
        retentionDays: 999,
      } as never,
    });

    const persisted = gateway.get('/repo/A');
    expect(persisted?.agents).toBeUndefined();
    expect(persisted?.retentionDays).toBe(14);
    expect(persisted?.language).toBe('en');
  });

  it('accepts a valid https externalLink', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({
      path: '/repo/A',
      patch: { externalLink: 'https://notion.so/team' },
    });

    expect(result.status).toBe('success');
    if (result.status === 'success') {
      expect(result.config.externalLink).toBe('https://notion.so/team');
    }
  });

  it('empty string externalLink removes the key from the persisted config', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base({ externalLink: 'https://old.example' }));
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { externalLink: '' } });

    expect(result.status).toBe('success');
    const persisted = gateway.get('/repo/A');
    expect(persisted?.externalLink).toBeUndefined();
  });

  it('persists a valid maxDiffLines value', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { maxDiffLines: 1500 } });

    expect(result.status).toBe('success');
    expect(gateway.get('/repo/A')?.maxDiffLines).toBe(1500);
  });

  it('removes maxDiffLines from the persisted config when set to null', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base({ maxDiffLines: 2000 }));
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { maxDiffLines: null } });

    expect(result.status).toBe('success');
    expect(gateway.get('/repo/A')?.maxDiffLines).toBeUndefined();
  });

  it('rejects a non-positive maxDiffLines value', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { maxDiffLines: -5 } });

    expect(result.status).toBe('invalid');
  });

  it('rejects http:// with "Le lien doit être en HTTPS"', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({
      path: '/repo/A',
      patch: { externalLink: 'http://insecure.example' },
    });

    expect(result).toEqual({ status: 'invalid', reason: 'Le lien doit être en HTTPS' });
  });

  it('rejects javascript: with "URL invalide"', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({
      path: '/repo/A',
      patch: { externalLink: 'javascript:alert(1)' },
    });

    expect(result).toEqual({ status: 'invalid', reason: 'URL invalide' });
  });

  it('rejects free text with "URL invalide"', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({
      path: '/repo/A',
      patch: { externalLink: 'not a url' },
    });

    expect(result).toEqual({ status: 'invalid', reason: 'URL invalide' });
  });

  it('returns "not-found" when the project has no config on disk', () => {
    const gateway = new StubProjectConfigGateway();
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/unknown', patch: { language: 'en' } });

    expect(result.status).toBe('not-found');
  });

  it('returns "malformed" when the config file is corrupt', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    gateway.forceMalformed('/repo/A');
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { language: 'en' } });

    expect(result.status).toBe('malformed');
  });

  it('returns "io-error" when the gateway write fails', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    gateway.forceIoError('disk full');
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { language: 'en' } });

    expect(result.status).toBe('io-error');
    if (result.status === 'io-error') {
      expect(result.reason).toBe('disk full');
    }
  });

  it('invokes the onUpdated hook with the merged config on success', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base({ language: 'fr' }));
    const observed: ProjectConfig[] = [];
    const usecase = new UpdateProjectConfigUseCase(gateway, (config) => {
      observed.push(config);
    });

    usecase.execute({ path: '/repo/A', patch: { language: 'en' } });

    expect(observed).toHaveLength(1);
    expect(observed[0].language).toBe('en');
  });

  it('converts a legacy qualityThreshold (7) to its grade', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { qualityThreshold: 7 } });

    expect(result.status).toBe('success');
    if (result.status === 'success') {
      expect(result.config.qualityThreshold).toBe('C');
    }
  });

  it('merges a grade letter as qualityThreshold', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { qualityThreshold: 'b' } });

    expect(result.status).toBe('success');
    if (result.status === 'success') {
      expect(result.config.qualityThreshold).toBe('B');
    }
  });

  it('rejects a qualityThreshold letter outside the grades', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { qualityThreshold: 'F' } });

    expect(result).toEqual({
      status: 'invalid',
      reason: 'qualityThreshold must be a grade from A to E',
    });
  });

  it('converts a legacy qualityThreshold of 10 to A', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { qualityThreshold: 10 } });

    expect(result.status).toBe('success');
    if (result.status === 'success') {
      expect(result.config.qualityThreshold).toBe('A');
    }
  });

  it('rejects qualityThreshold below 0', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { qualityThreshold: -1 } });

    expect(result).toEqual({
      status: 'invalid',
      reason: 'qualityThreshold must be a grade from A to E',
    });
  });

  it('rejects qualityThreshold above 10', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { qualityThreshold: 11 } });

    expect(result).toEqual({
      status: 'invalid',
      reason: 'qualityThreshold must be a grade from A to E',
    });
  });

  it('rejects non-integer qualityThreshold', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { qualityThreshold: 7.5 } });

    expect(result).toEqual({
      status: 'invalid',
      reason: 'qualityThreshold must be a grade from A to E',
    });
  });

  it('null qualityThreshold removes the key from the persisted config', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base({ qualityThreshold: 'C' }));
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { qualityThreshold: null } });

    expect(result.status).toBe('success');
    const persisted = gateway.get('/repo/A');
    expect(persisted?.qualityThreshold).toBeUndefined();
  });

  it('merges a valid maxConcurrentReviews (4) into the persisted config', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { maxConcurrentReviews: 4 } });

    expect(result.status).toBe('success');
    if (result.status === 'success') {
      expect(result.config.maxConcurrentReviews).toBe(4);
    }
  });

  it('rejects maxConcurrentReviews 0 with French range message', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { maxConcurrentReviews: 0 } });

    expect(result).toEqual({
      status: 'invalid',
      reason: 'La valeur doit être comprise entre 1 et 10',
    });
  });

  it('rejects maxConcurrentReviews 11 with French range message', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { maxConcurrentReviews: 11 } });

    expect(result).toEqual({
      status: 'invalid',
      reason: 'La valeur doit être comprise entre 1 et 10',
    });
  });

  it('rejects non-integer maxConcurrentReviews with French integer message', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { maxConcurrentReviews: 2.5 } });

    expect(result).toEqual({
      status: 'invalid',
      reason: 'La valeur doit être un nombre entier',
    });
  });

  it('rejects non-numeric maxConcurrentReviews with French integer message', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({
      path: '/repo/A',
      patch: { maxConcurrentReviews: 'abc' as never },
    });

    expect(result).toEqual({
      status: 'invalid',
      reason: 'La valeur doit être un nombre entier',
    });
  });

  it('rejects empty string maxConcurrentReviews with French required message', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({
      path: '/repo/A',
      patch: { maxConcurrentReviews: '' as never },
    });

    expect(result).toEqual({
      status: 'invalid',
      reason: 'La valeur est obligatoire',
    });
  });

  it('null maxConcurrentReviews removes the key from the persisted config', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base({ maxConcurrentReviews: 4 }));
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({
      path: '/repo/A',
      patch: { maxConcurrentReviews: null },
    });

    expect(result.status).toBe('success');
    const persisted = gateway.get('/repo/A');
    expect(persisted?.maxConcurrentReviews).toBeUndefined();
  });

  describe('review mode', () => {
    it('switches review.mode to orchestrated and keeps the other review settings', () => {
      const gateway = new StubProjectConfigGateway();
      gateway.set(
        '/repo/A',
        base({
          qualityThreshold: 'B',
          review: {
            mode: 'single',
            orchestratedTimeoutMinutes: 60,
            roleTimeoutMinutes: 20,
            roles: { 'lot:bugs': { model: 'sonnet' } },
          },
        }),
      );
      const usecase = new UpdateProjectConfigUseCase(gateway);

      const result = usecase.execute({
        path: '/repo/A',
        patch: { review: { mode: 'orchestrated' } },
      });

      expect(result.status).toBe('success');
      const persisted = gateway.get('/repo/A');
      expect(persisted?.review).toEqual({
        mode: 'orchestrated',
        orchestratedTimeoutMinutes: 60,
        roleTimeoutMinutes: 20,
        roles: { 'lot:bugs': { model: 'sonnet' } },
      });
      expect(persisted?.qualityThreshold).toBe('B');
    });

    it('switches a project without review settings to orchestrated', () => {
      const gateway = new StubProjectConfigGateway();
      gateway.set('/repo/A', base());
      const usecase = new UpdateProjectConfigUseCase(gateway);

      const result = usecase.execute({
        path: '/repo/A',
        patch: { review: { mode: 'orchestrated' } },
      });

      expect(result.status).toBe('success');
      expect(gateway.get('/repo/A')?.review?.mode).toBe('orchestrated');
    });

    it('refuses an unknown review.mode, naming the key and the accepted modes, and leaves the config untouched', () => {
      const gateway = new StubProjectConfigGateway();
      gateway.set(
        '/repo/A',
        base({
          review: {
            mode: 'single',
            orchestratedTimeoutMinutes: null,
            roleTimeoutMinutes: null,
            roles: {},
          },
        }),
      );
      const usecase = new UpdateProjectConfigUseCase(gateway);

      const result = usecase.execute({ path: '/repo/A', patch: { review: { mode: 'parallel' } } });

      expect(result.status).toBe('invalid');
      if (result.status === 'invalid') {
        expect(result.reason).toMatch(/review\.mode.*"single".*"orchestrated"/);
      }
      expect(gateway.get('/repo/A')?.review?.mode).toBe('single');
    });

    it('leaves a project without review settings untouched when single is saved, absent already meaning single', () => {
      const gateway = new StubProjectConfigGateway();
      gateway.set('/repo/A', base());
      const usecase = new UpdateProjectConfigUseCase(gateway);

      const result = usecase.execute({ path: '/repo/A', patch: { review: { mode: 'single' } } });

      expect(result.status).toBe('success');
      expect(gateway.get('/repo/A')?.review).toBeUndefined();
    });

    it('only edits review.mode, ignoring any other review setting sent in the patch', () => {
      const gateway = new StubProjectConfigGateway();
      gateway.set(
        '/repo/A',
        base({
          review: {
            mode: null,
            orchestratedTimeoutMinutes: 60,
            roleTimeoutMinutes: null,
            roles: {},
          },
        }),
      );
      const usecase = new UpdateProjectConfigUseCase(gateway);

      usecase.execute({
        path: '/repo/A',
        patch: {
          review: {
            mode: 'orchestrated',
            orchestratedTimeoutMinutes: 5,
            roles: { arbitre: { model: 'haiku' } },
          },
        } as never,
      });

      expect(gateway.get('/repo/A')?.review).toEqual({
        mode: 'orchestrated',
        orchestratedTimeoutMinutes: 60,
        roleTimeoutMinutes: null,
        roles: {},
      });
    });
  });

  it('merges a valid dormantThresholdDays (14, 30, 45, 60) into the persisted config', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { dormantThresholdDays: 14 } });

    expect(result.status).toBe('success');
    if (result.status === 'success') {
      expect(result.config.dormantThresholdDays).toBe(14);
    }
  });

  it('rejects a disallowed dormantThresholdDays value', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base());
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { dormantThresholdDays: 21 } });

    expect(result.status).toBe('invalid');
  });

  it('null dormantThresholdDays removes the key so default 30 applies', () => {
    const gateway = new StubProjectConfigGateway();
    gateway.set('/repo/A', base({ dormantThresholdDays: 14 }));
    const usecase = new UpdateProjectConfigUseCase(gateway);

    const result = usecase.execute({ path: '/repo/A', patch: { dormantThresholdDays: null } });

    expect(result.status).toBe('success');
    expect(gateway.get('/repo/A')?.dormantThresholdDays).toBeUndefined();
  });

  describe('review SLA configuration', () => {
    it('merges valid reviewSlaHours and reviewSlaWarningPercent without affecting other projects', () => {
      const gateway = new StubProjectConfigGateway();
      gateway.set('/repo/A', base({ reviewSlaHours: 48, reviewSlaWarningPercent: 80 }));
      gateway.set('/repo/B', base({ reviewSlaHours: 48, reviewSlaWarningPercent: 80 }));
      const usecase = new UpdateProjectConfigUseCase(gateway);

      const result = usecase.execute({
        path: '/repo/A',
        patch: { reviewSlaHours: 24 },
      });

      expect(result.status).toBe('success');
      if (result.status === 'success') {
        expect(result.config.reviewSlaHours).toBe(24);
        expect(result.config.reviewSlaWarningPercent).toBe(80);
      }
      expect(gateway.get('/repo/B')?.reviewSlaHours).toBe(48);
      expect(gateway.get('/repo/B')?.reviewSlaWarningPercent).toBe(80);
    });

    it('rejects out-of-range or non-integer reviewSlaHours with exact French error', () => {
      const gateway = new StubProjectConfigGateway();
      gateway.set('/repo/A', base());
      const usecase = new UpdateProjectConfigUseCase(gateway);

      for (const invalid of [2, 3, 121, 200, 12.5]) {
        expect(usecase.execute({ path: '/repo/A', patch: { reviewSlaHours: invalid } })).toEqual({
          status: 'invalid',
          reason: 'Le délai SLA doit être compris entre 4 et 120 heures',
        });
      }
    });

    it('rejects out-of-range or non-integer reviewSlaWarningPercent with exact French error', () => {
      const gateway = new StubProjectConfigGateway();
      gateway.set('/repo/A', base());
      const usecase = new UpdateProjectConfigUseCase(gateway);

      for (const invalid of [20, 49, 91, 95, 75.5]) {
        expect(
          usecase.execute({ path: '/repo/A', patch: { reviewSlaWarningPercent: invalid } }),
        ).toEqual({
          status: 'invalid',
          reason: "Le seuil d'alerte doit être compris entre 50 % et 90 %",
        });
      }
    });

    it('removes reviewSlaHours and reviewSlaWarningPercent when patched with null', () => {
      const gateway = new StubProjectConfigGateway();
      gateway.set('/repo/A', base({ reviewSlaHours: 48, reviewSlaWarningPercent: 80 }));
      const usecase = new UpdateProjectConfigUseCase(gateway);

      const result = usecase.execute({
        path: '/repo/A',
        patch: { reviewSlaHours: null, reviewSlaWarningPercent: null },
      });

      expect(result.status).toBe('success');
      expect(gateway.get('/repo/A')?.reviewSlaHours).toBeUndefined();
      expect(gateway.get('/repo/A')?.reviewSlaWarningPercent).toBeUndefined();
    });
  });
});
