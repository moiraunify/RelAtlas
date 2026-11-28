import type { Diagnostic } from '@relatlas/contracts';

export type Status = { name: string; version: string; nodeCount: number; edgeCount: number; projectCount: number; revision: string; diagnostics: Diagnostic[]; demo: boolean };
export async function get<T>(route: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api/v1${route}`, { signal });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || `请求失败 ${response.status}`);
  return data;
}
