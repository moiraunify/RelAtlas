import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

type NativeFiles = {
  exchangeFiles(candidate: string, target: string): boolean;
  copyReplacementMetadata(source: string, candidate: string): boolean;
};

const file = fileURLToPath(new URL('../../../.data/generated/relatlas-files.node', import.meta.url));
const native: NativeFiles | undefined = process.platform === 'linux' && existsSync(file)
  ? createRequire(import.meta.url)(file) as NativeFiles : undefined;

export function hasNativeFileOperations(): boolean {
  return native !== undefined;
}

export function exchangeFiles(candidate: string, target: string): boolean {
  return native?.exchangeFiles(candidate, target) ?? false;
}

export function copyReplacementMetadata(source: string, candidate: string): boolean {
  return native?.copyReplacementMetadata(source, candidate) ?? false;
}
