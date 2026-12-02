import type { Diagnostic, Project, ProjectCreateInput } from '@relatlas/contracts';

export type Status = { name: string; version: string; nodeCount: number; edgeCount: number; projectCount: number; revision: string; diagnostics: Diagnostic[]; demo: boolean };
async function request<T>(route: string, options: RequestInit): Promise<T> {
  const response = await fetch(`/api/v1${route}`, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || `请求失败 ${response.status}`);
  return data;
}

export function get<T>(route: string, signal?: AbortSignal) {
  return request<T>(route, { signal });
}

export function createProject(input: ProjectCreateInput) {
  return request<{ project: Project }>('/projects', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  });
}
