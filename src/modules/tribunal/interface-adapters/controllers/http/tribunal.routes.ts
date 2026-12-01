import type { FastifyPluginAsync } from 'fastify';

import type { GetTribunalHearingUseCase } from '@/modules/tribunal/usecases/getTribunalHearing.usecase.js';
import type { ListProjectTribunalHearingsUseCase } from '@/modules/tribunal/usecases/listProjectTribunalHearings.usecase.js';

export interface TribunalRoutesOptions {
  listProjectTribunalHearings: Pick<ListProjectTribunalHearingsUseCase, 'execute'>;
  getTribunalHearing: Pick<GetTribunalHearingUseCase, 'execute'>;
  getRepositories: () => Array<{ localPath: string; enabled: boolean }>;
}

export const tribunalRoutes: FastifyPluginAsync<TribunalRoutesOptions> = async (
  fastify,
  options,
) => {
  fastify.get<{ Querystring: { path?: string } }>('/api/tribunal', async (request, reply) => {
    const localPath = request.query.path?.trim() ?? '';
    if (!localPath.startsWith('/') || localPath.includes('..')) {
      return reply.code(400).send({ error: 'Chemin du projet requis' });
    }
    const known = options
      .getRepositories()
      .some((repo) => repo.enabled && repo.localPath === localPath);
    if (!known) {
      return reply.code(400).send({ error: 'Projet inconnu ou désactivé' });
    }
    const overview = await options.listProjectTribunalHearings.execute({ localPath });
    return reply.header('cache-control', 'no-store').send(overview);
  });

  fastify.get<{ Params: { jobId: string }; Querystring: { now?: string } }>(
    '/api/tribunal/:jobId',
    async (request, reply) => {
      const jobId = decodeURIComponent(request.params.jobId ?? '').trim();
      if (jobId.length === 0) {
        return reply.code(400).send({ error: 'Identifiant de job requis' });
      }
      const parsedNow = request.query.now ? new Date(request.query.now) : new Date();
      const now = Number.isNaN(parsedNow.getTime()) ? new Date() : parsedNow;

      const snapshot = await options.getTribunalHearing.execute({ jobId, now });
      if (snapshot === null) {
        return reply.code(404).send({ error: 'Audience introuvable' });
      }
      return reply.header('cache-control', 'no-store').send(snapshot);
    },
  );
};
