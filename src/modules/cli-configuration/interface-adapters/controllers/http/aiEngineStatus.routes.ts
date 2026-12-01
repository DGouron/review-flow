import type { FastifyPluginAsync } from 'fastify';

import type { CheckAiEngineHealthUseCase } from '@/modules/cli-configuration/usecases/aiEngineHealth/checkAiEngineHealth.usecase.js';

export interface AiEngineStatusRoutesOptions {
  checkAiEngineHealth: CheckAiEngineHealthUseCase;
}

export const aiEngineStatusRoutes: FastifyPluginAsync<AiEngineStatusRoutesOptions> = async (
  fastify,
  options,
) => {
  fastify.get<{ Querystring: { provider?: string; projectPath?: string } }>(
    '/api/ai-engine/status',
    async (request, reply) => {
      const result = await options.checkAiEngineHealth.execute({
        provider: request.query.provider,
        projectPath: request.query.projectPath,
      });

      if (result.status === 'invalid') {
        reply.code(400).send({ error: result.reason });
        return;
      }

      return result.health;
    },
  );
};
