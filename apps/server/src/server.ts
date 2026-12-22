import { existsSync } from 'node:fs';
import path from 'node:path';
import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import { z } from 'zod';
import type { StoragePaths } from '@relatlas/storage';
import { registerThreads } from './threads';
import { RelAtlasError, type KnowledgeStore } from '@relatlas/core';
import { draftInputSchema, projectStatusSchema, projectCreateSchema, projectMutationSchema } from '@relatlas/contracts';

export function createServer(store: KnowledgeStore, webRoot?: string, options: {
  desktop?: boolean;
  vaultKey?: string;
  paths?: StoragePaths;
  onIndexPending?: () => void;
} = {}) {
  const app = Fastify({ logger: false, bodyLimit: 150_000 });
  const vaultKey = options.paths?.vaultKey ?? options.vaultKey;
  const status = () => ({ name: 'RelAtlas', version: options.desktop ? '0.2.5' : '0.1.0', ...store.status(), ...(vaultKey && { vaultKey }) });
  const querySchema = z.object({ projectId: z.string().optional() });
  app.addHook('onRequest', async (request, reply) => {
    const origin = request.headers.origin;
    const host = request.headers.host ?? '';
    // The service is local-only. Do not allow web pages on arbitrary origins to read or write the vault.
    if (host && !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) return reply.code(403).send({ error: { code: 'INVALID_HOST', message: '仅允许本机访问' } });
    if (origin && origin !== `http://${host}` && (options.desktop || !/^http:\/\/(127\.0\.0\.1|localhost):5173$/.test(origin))) {
      return reply.code(403).send({ error: { code: 'INVALID_ORIGIN', message: '来源未获允许' } });
    }
    if (options.desktop) reply.header('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'");
    reply.header('X-Content-Type-Options', 'nosniff');
  });
  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof z.ZodError) return reply.code(400).send({ error: { code: 'INVALID_INPUT', message: error.issues.map(i => i.message).join('; ') } });
    if (error instanceof RelAtlasError) {
      if (error.receipt?.fileEffect === 'published' && error.receipt.projection === 'pending' && !error.receipt.recoveryRequired) options.onIndexPending?.();
      return reply.code(error.statusCode).send({ error: { code: error.code, message: error.message, ...(error.receipt && { receipt: error.receipt }) } });
    }
    const statusCode = (error as { statusCode?: number }).statusCode;
    if (statusCode && statusCode < 500) return reply.code(statusCode).send({ error: { code: 'BAD_REQUEST', message: '请求格式不正确' } });
    app.log.error(error);
    return reply.code(500).send({ error: { code: 'INTERNAL_ERROR', message: '内部错误，请检查服务日志' } });
  });
  if (options.paths) {
    const paths = options.paths;
    app.register(async child => registerThreads(child, store, paths), { prefix: '/api/v1' });
  }
  app.addHook('preHandler', async request => {
    const route = request.routeOptions.url;
    if (route?.startsWith('/api/v1/') && !route.startsWith('/api/v1/threads') && route !== '/api/v1/status' && route !== '/api/v1/index/rebuild') store.requireSnapshot();
  });
  app.get('/api/v1/status', async () => status());
  app.post('/api/v1/index/rebuild', async () => {
    try { await store.reload(); }
    catch (error) {
      if (error instanceof RelAtlasError) throw error;
      throw new RelAtlasError('INDEX_UPDATE_FAILED', '无法更新知识索引，请检查服务日志。', 503);
    }
    return status();
  });
  app.get('/api/v1/projects', async request => {
    const { status } = z.object({ status: z.union([projectStatusSchema, z.literal('all')]).default('active') }).parse(request.query);
    return { projects: store.projects(status) };
  });
  app.post('/api/v1/projects', async (request, reply) => {
    const expectedVault = request.headers['x-relatlas-vault-key'];
    if (vaultKey && expectedVault !== undefined && expectedVault !== vaultKey) {
      throw new RelAtlasError('VAULT_CHANGED', '当前 Vault 已切换，未执行原创建请求。', 409);
    }
    const result = await store.createProject(projectCreateSchema.parse(request.body));
    return reply.code(result.receipt.replayed ? 200 : 201).send(result);
  });
  for (const action of ['archive', 'restore', 'delete'] as const) {
    app.route({ method: action === 'delete' ? 'DELETE' : 'POST', url: `/api/v1/projects/:id${action === 'delete' ? '' : `/${action}`}`,
      handler: async request => store.mutateProject(z.object({ id: z.string().min(1) }).parse(request.params).id, action, projectMutationSchema.parse(request.body)) });
  }
  app.get('/api/v1/graphs/global', async () => store.globalGraph());
  app.get('/api/v1/graphs/classic', async request => {
    const { projectId } = z.object({ projectId: z.string().min(1) }).parse(request.query);
    return store.projectGraph(projectId);
  });
  app.get('/api/v1/graphs/geographic', async request => store.geographic(querySchema.parse(request.query).projectId));
  app.get('/api/v1/nodes/:id', async request => store.read(z.object({ id: z.string() }).parse(request.params).id));
  app.get('/api/v1/search', async request => {
    const query = z.object({ q: z.string().trim().min(1).max(300), projectId: z.string().optional(), limit: z.coerce.number().int().min(1).max(100).default(20) }).parse(request.query);
    return { hits: store.search(query.q, query.projectId, query.limit) };
  });
  app.post('/api/v1/drafts', async (request, reply) => {
    const result = await store.createDraft(draftInputSchema.parse(request.body));
    return reply.code(result.receipt.replayed ? 200 : 201).send(result);
  });
  if (webRoot && existsSync(path.join(webRoot, 'index.html'))) {
    app.register(fastifyStatic, {
      root: webRoot,
      preCompressed: true,
      setHeaders(reply, file) {
        const hashedAsset = path.dirname(file) === path.join(webRoot, 'assets')
          && /-[\w-]{8}\.(js|css|bin)(?:\.gz)?$/.test(path.basename(file));
        reply.header('Cache-Control', hashedAsset ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    });
    app.setNotFoundHandler((request, reply) => {
      if (request.method === 'GET' && !request.url.startsWith('/api/') && !path.posix.extname(request.url.split('?')[0])) return reply.sendFile('index.html');
      return reply.code(404).send({ error: { code: 'NOT_FOUND', message: '未找到资源' } });
    });
  }
  return app;
}
