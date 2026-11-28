import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { config } from 'dotenv';
import { seedData, serializeSeed } from './seed-data.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
config({ path: path.join(root, '.env'), quiet: true });
const vault = path.resolve(root, process.env.RELATLAS_VAULT_PATH || 'vault');
if (existsSync(vault)) {
  console.log(`保留现有 Vault：${vault}（不会覆盖或重新添加示例）`);
} else {
  await mkdir(vault, { recursive: true });
  for (const item of seedData) {
    const dir = item.type === 'project' ? 'Projects' : item.type === 'place' || item.type === 'person' || item.type === 'organization' ? 'Entities' : 'Notes';
    await mkdir(path.join(vault, dir), { recursive: true });
    await writeFile(path.join(vault, dir, `${item.title}.md`), serializeSeed(item), { encoding: 'utf8', flag: 'wx' });
  }
  await mkdir(path.join(vault, '.obsidian'));
  await writeFile(path.join(vault, '.obsidian/app.json'), JSON.stringify({ alwaysUpdateLinks: true, newLinkFormat: 'shortest' }, null, 2));
  console.log(`新建 Vault：${vault}\n已写入 ${seedData.length} 篇示例 Markdown。人物、机构和合作关系均为虚构。`);
}
