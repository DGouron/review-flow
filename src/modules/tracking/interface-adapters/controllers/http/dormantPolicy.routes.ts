import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import type { Logger } from 'pino';
import { z } from 'zod';

import type { CloseDormantMergeRequestsUseCase } from '@/modules/tracking/usecases/tracking/closeDormantMergeRequests.usecase.js';
import type { ParkMergeRequestsUseCase } from '@/modules/tracking/usecases/tracking/parkMergeRequests.usecase.js';
import type { UnparkMergeRequestsUseCase } from '@/modules/tracking/usecases/tracking/unparkMergeRequests.usecase.js';

export interface DormantPolicyRoutesOptions {
  parkMergeRequests: ParkMergeRequestsUseCase;
  unparkMergeRequests: UnparkMergeRequestsUseCase;
  closeDormantMergeRequests: CloseDormantMergeRequestsUseCase;
  logger: Logger;
}

const projectPathSchema = z
  .string()
  .trim()
  .refine((path) => path.startsWith('/') && !path.includes('..'));

const parkRequestSchema = z.object({
  projectPath: projectPathSchema,
  mrIds: z.array(z.string().min(1)).min(1).max(200),
});

const closeDormantRequestSchema = z.object({
  projectPath: projectPathSchema,
  mrIds: z.array(z.string().min(1)).min(1).max(200),
  comment: z.string().trim().min(1).max(4000),
});

function registerParkRoutes(fastify: FastifyInstance, options: DormantPolicyRoutesOptions): void {
  fastify.post('/api/mr-tracking/park', async (request, reply) => {
    const parsed = parkRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      reply.code(400);
      return { success: false, error: 'projectPath and mrIds required' };
    }
    const result = options.parkMergeRequests.execute(parsed.data);
    options.logger.info(
      { projectPath: parsed.data.projectPath, parked: result.parked.length },
      'Merge requests parked locally',
    );
    return { success: true, ...result };
  });

  fastify.post('/api/mr-tracking/unpark', async (request, reply) => {
    const parsed = parkRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      reply.code(400);
      return { success: false, error: 'projectPath and mrIds required' };
    }
    const result = options.unparkMergeRequests.execute(parsed.data);
    options.logger.info(
      { projectPath: parsed.data.projectPath, unparked: result.unparked.length },
      'Merge requests unparked',
    );
    return { success: true, ...result };
  });
}

function registerCloseDormantRoute(
  fastify: FastifyInstance,
  options: DormantPolicyRoutesOptions,
): void {
  fastify.post('/api/mr-tracking/close-dormant', async (request, reply) => {
    const parsed = closeDormantRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      reply.code(400);
      return { success: false, error: 'projectPath, mrIds, and comment required' };
    }
    const result = await options.closeDormantMergeRequests.execute(parsed.data);
    options.logger.info(
      {
        projectPath: parsed.data.projectPath,
        closed: result.closed.length,
        failed: result.failed.length,
      },
      'Dormant merge requests closed on platform',
    );
    return { success: result.failed.length === 0, ...result };
  });
}

export const dormantPolicyRoutes: FastifyPluginAsync<DormantPolicyRoutesOptions> = async (
  fastify,
  options,
) => {
  registerParkRoutes(fastify, options);
  registerCloseDormantRoute(fastify, options);
};
