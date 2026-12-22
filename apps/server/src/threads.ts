import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { chatTurnSchema, threadIdSchema, threadMutationSchema } from '@relatlas/contracts';
import { RelAtlasError, type KnowledgeStore } from '@relatlas/core';
import { SqliteThreads, type StoragePaths } from '@relatlas/storage';

export function registerThreads(app: FastifyInstance, store: KnowledgeStore, paths: StoragePaths) {
  // Open on demand. A broken history database must not prevent knowledge access or index maintenance.
  let history: SqliteThreads | undefined;
  function threads() {
    try { return history ??= SqliteThreads.open(paths); }
    catch (error) {
      app.log.error(error);
      throw new RelAtlasError('HISTORY_UNAVAILABLE', '无法打开对话历史，请检查运行库版本、绑定和文件权限。', 503);
    }
  }
  app.addHook('onClose', async () => history?.close());
  app.addHook('onRequest', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    if (request.headers['x-relatlas-vault-key'] !== paths.vaultKey) {
      throw new RelAtlasError('VAULT_CHANGED', '请重新打开当前 Vault。', 409);
    }
  });
  app.get('/threads', async request => {
    const { status } = z.object({ status: z.enum(['active','archived']).default('active') }).strict().parse(request.query);
    return { threads: threads().list(status) };
  });
  app.post('/threads', async (request, reply) => {
    const { id } = threadIdSchema.parse(request.body);
    const result = threads().create(id);
    return reply.code(result.replayed ? 200 : 201).send(result);
  });
  app.get('/threads/:id', async request => {
    const { id } = threadIdSchema.parse(request.params);
    return { thread: threads().read(id) };
  });
  app.post('/threads/:id/turns', async (request, reply) => {
    const { id } = threadIdSchema.parse(request.params);
    const turn = chatTurnSchema.parse(request.body);
    const result = threads().append(id, turn.id, turn.question, () => {
      store.requireSnapshot();
      return store.search(turn.question, undefined, 5).map(({ node }) => {
        const { id, title, kind, graphType, projectIds, revision, filePath, summary } = node;
        return { id, title, kind, graphType, projectIds, revision, filePath, summary };
      });
    });
    return reply.code(result.replayed ? 200 : 201).send(result);
  });
  for (const action of ['archive','restore','delete'] as const) {
    app.route({
      method: action === 'delete' ? 'DELETE' : 'POST',
      url: '/threads/:id' + (action === 'delete' ? '' : '/' + action),
      handler: async request => {
        const { id } = threadIdSchema.parse(request.params);
        const { expectedVersion } = threadMutationSchema.parse(request.body);
        return threads().mutate(id, action, expectedVersion);
      },
    });
  }
}
