import { tr } from './language';
import type { Diagnostic, GraphRevisions, IndexSync, MutationReceipt, ProjectCreateInput, ProjectCreateResult } from '@relatlas/contracts';

export type Status = {
  name: string; version: string; nodeCount: number; edgeCount: number; projectCount: number;
  revision: string; diagnostics: Diagnostic[]; demo: boolean;
  vaultKey?: string;
  sync?: IndexSync;
  graphRevisions?: GraphRevisions;
};

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code: string, readonly receipt?: MutationReceipt) {
    super(message);
  }
}

async function request<T>(route: string, options: RequestInit): Promise<T> {
  const response = await fetch(`/api/v1${route}`, options);
  const data = await response.json().catch(() => {
    throw new ApiError(`${tr('服务响应无法读取')} (${response.status})`, response.status, 'INVALID_RESPONSE');
  });
  if (!response.ok) {
    const error = data?.error;
    throw new ApiError(error?.message || `${tr('请求失败')} ${response.status}`, response.status, error?.code || 'REQUEST_FAILED', error?.receipt);
  }
  return data;
}

export function get<T>(route: string, signal?: AbortSignal) {
  return request<T>(route, { signal });
}

export function rebuildIndex() {
  return request<Status>('/index/rebuild', { method: 'POST' });
}

export function createProject(input: ProjectCreateInput, vaultKey?: string) {
  return request<ProjectCreateResult>('/projects', {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(vaultKey && { 'X-RelAtlas-Vault-Key': vaultKey }) }, body: JSON.stringify(input),
  });
}

export function threadRequest<T>(vaultKey: string, path: string, method = 'GET', body?: object) {
  return request<T>('/threads' + path, {
    method, signal: AbortSignal.timeout(15_000),
    headers: { 'X-RelAtlas-Vault-Key': vaultKey, ...(body && { 'Content-Type': 'application/json' }) },
    body: JSON.stringify(body),
  });
}
