import { SqliteThreads, storagePaths } from '@relatlas/storage';
import { dataRoot } from './config';

const [source, destination] = process.argv.slice(2);
if (!source || !destination) throw new Error('用法：npm run chat:import -- <备份的 runtime.sqlite> <目标 Vault 目录>');
const threads = SqliteThreads.open(await storagePaths(destination, dataRoot));
try {
  threads.importHistory(source);
  console.log('已复制对话历史，源文件保留。');
} finally { threads.close(); }
