import { createHash } from 'node:crypto';
import { mkdir, realpath } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { StorageError } from './schema';

export function isInside(root: string, candidate: string) {
  const relative = path.relative(root, candidate);
  return relative === '' || (!path.isAbsolute(relative) && relative !== '..' && !relative.startsWith(`..${path.sep}`));
}

export function defaultDataDirectory(platform = process.platform, env = process.env, home = homedir()) {
  if (platform === 'win32') return path.join(env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'), 'RelAtlas');
  if (platform === 'darwin') return path.join(home, 'Library', 'Application Support', 'RelAtlas');
  const xdg = env.XDG_DATA_HOME;
  return path.join(xdg && path.isAbsolute(xdg) ? xdg : path.join(home, '.local', 'share'), 'relatlas');
}

// Resolve symlinks in existing ancestors before creating a configurable directory.
async function prospectiveRealpath(directory: string): Promise<string> {
  try { return await realpath(directory); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    const parent = path.dirname(directory);
    if (parent === directory) throw error;
    return path.join(await prospectiveRealpath(parent), path.basename(directory));
  }
}

export type StoragePaths = { vaultPath: string; vaultKey: string; dataDirectory: string; indexFile: string };

export async function storagePaths(vaultPath: string, dataRoot: string): Promise<StoragePaths> {
  const canonicalVault = await realpath(vaultPath);
  const identity = process.platform === 'win32' ? canonicalVault.toLowerCase() : canonicalVault;
  const vaultKey = createHash('sha256').update(identity).digest('hex');
  const root = await prospectiveRealpath(path.resolve(dataRoot));
  const directory = path.join(root, 'vaults', vaultKey);
  const actual = await prospectiveRealpath(directory);
  if (isInside(canonicalVault, root) || isInside(canonicalVault, actual) || !isInside(root, actual) || path.relative(directory, actual) !== '') {
    throw new StorageError('UNSAFE_DATA_DIRECTORY', '运行数据目录必须位于 Vault 外部，且不能通过链接指向其他存储目录。');
  }
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const dataDirectory = await realpath(directory);
  if (!isInside(root, dataDirectory) || isInside(canonicalVault, dataDirectory) || path.relative(directory, dataDirectory) !== '') throw new StorageError('UNSAFE_DATA_DIRECTORY', '运行数据目录路径发生变化');
  return { vaultPath: canonicalVault, vaultKey, dataDirectory, indexFile: path.join(dataDirectory, 'index.sqlite') };
}
