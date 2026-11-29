import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import { defaultDataDirectory } from '@relatlas/storage';

export const repositoryRoot = fileURLToPath(new URL('../../../', import.meta.url));
config({ path: path.join(repositoryRoot, '.env'), quiet: true });
export const vaultPath = path.resolve(repositoryRoot, process.env.RELATLAS_VAULT_PATH || 'vault');
export const dataRoot = process.env.RELATLAS_DATA_DIR
  ? path.resolve(repositoryRoot, process.env.RELATLAS_DATA_DIR)
  : defaultDataDirectory();
export const port = Number(process.env.RELATLAS_PORT || 4310);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('RELATLAS_PORT 必须是有效端口');
