import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';

export const repositoryRoot = fileURLToPath(new URL('../../../', import.meta.url));
config({ path: path.join(repositoryRoot, '.env'), quiet: true });
export const vaultPath = path.resolve(repositoryRoot, process.env.CBRAIN_VAULT_PATH || 'vault');
export const port = Number(process.env.CBRAIN_PORT || 4310);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('CBRAIN_PORT 必须是有效端口');
