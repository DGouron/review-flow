import type { FastifyPluginAsync } from 'fastify';
import type { Logger } from 'pino';
import { z } from 'zod';

import type { ApplyPreventiveActionUseCase } from '@/modules/statistics-insights/usecases/teamIntelligence/applyPreventiveAction.usecase.js';
import type { GetTeamIntelligenceUseCase } from '@/modules/statistics-insights/usecases/teamIntelligence/getTeamIntelligence.usecase.js';
import type { ToggleCoReviewerPairingUseCase } from '@/modules/statistics-insights/usecases/teamIntelligence/toggleCoReviewerPairing.usecase.js';

export interface TeamIntelligenceRoutesOptions {
  getTeamIntelligence: GetTeamIntelligenceUseCase;
  toggleCoReviewerPairing: ToggleCoReviewerPairingUseCase;
  applyPreventiveAction: ApplyPreventiveActionUseCase;
  logger: Logger;
}

const projectPathSchema = z
  .string()
  .trim()
  .refine((value) => value.startsWith('/') && !value.includes('..'), {
    message: 'Chemin du projet requis',
  });

const pairingBodySchema = z.object({
  path: projectPathSchema,
  scope: z.string().trim().min(1, 'Scope requis'),
  coReviewer: z.string().nullable(),
});

const applyActionBodySchema = z.discriminatedUnion('actionType', [
  z.object({
    path: projectPathSchema,
    patternId: z.string().trim().min(1),
    actionType: z.literal('config-budget'),
    maxDiffLines: z.number().int().positive(),
  }),
  z.object({
    path: projectPathSchema,
    patternId: z.string().trim().min(1),
    actionType: z.literal('snippet'),
    targetRelativePath: z.string().trim().min(1),
    content: z.string().min(1),
  }),
]);

export const teamIntelligenceRoutes: FastifyPluginAsync<TeamIntelligenceRoutesOptions> = async (
  fastify,
  options,
) => {
  const { getTeamIntelligence, toggleCoReviewerPairing, applyPreventiveAction, logger } = options;

  fastify.get<{ Querystring: { path?: string } }>(
    '/api/team-intelligence',
    async (request, reply) => {
      const parsedPath = projectPathSchema.safeParse(request.query.path ?? '');
      if (!parsedPath.success) {
        reply.status(400).send({ error: 'Chemin du projet requis' });
        return;
      }
      return getTeamIntelligence.execute({ projectPath: parsedPath.data });
    },
  );

  fastify.put('/api/team-intelligence/pairings', async (request, reply) => {
    const parsed = pairingBodySchema.safeParse(request.body);
    if (!parsed.success) {
      reply.status(400).send({ error: parsed.error.issues[0]?.message ?? 'Requête invalide' });
      return;
    }

    const result = toggleCoReviewerPairing.execute({
      projectPath: parsed.data.path,
      scope: parsed.data.scope,
      coReviewer: parsed.data.coReviewer,
    });
    if (!result.ok) {
      reply.status(400).send({ error: result.reason });
      return;
    }

    return { success: true, pairings: result.state.coReviewerPairings };
  });

  fastify.post('/api/team-intelligence/actions/apply', async (request, reply) => {
    const parsed = applyActionBodySchema.safeParse(request.body);
    if (!parsed.success) {
      reply.status(400).send({ error: parsed.error.issues[0]?.message ?? 'Requête invalide' });
      return;
    }

    const body = parsed.data;
    const result =
      body.actionType === 'config-budget'
        ? applyPreventiveAction.execute({
            projectPath: body.path,
            patternId: body.patternId,
            actionType: 'config-budget',
            maxDiffLines: body.maxDiffLines,
          })
        : applyPreventiveAction.execute({
            projectPath: body.path,
            patternId: body.patternId,
            actionType: 'snippet',
            targetRelativePath: body.targetRelativePath,
            content: body.content,
          });

    if (!result.ok) {
      logger.warn(
        { patternId: body.patternId, reason: result.reason },
        'Preventive action rejected',
      );
      reply.status(422).send({ error: result.reason });
      return;
    }

    return {
      success: true,
      patternId: result.patternId,
      appliedPath: result.appliedPath,
      maxDiffLines: result.maxDiffLines,
      appliedPatternIds: result.state.appliedPatternIds,
    };
  });
};
