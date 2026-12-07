import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

if (process.platform === 'linux') {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const source = path.join(root, 'packages/core/native/file-exchange.c');
  const output = path.join(root, '.data/generated/relatlas-files.node');
  const built = statSync(output, { throwIfNoEntry: false });
  if (!built || built.mtimeMs < statSync(source).mtimeMs) {
    const include = [
      path.resolve(path.dirname(process.execPath), '../include/node'),
      '/usr/include/node', '/usr/local/include/node',
    ].find(directory => existsSync(path.join(directory, 'node_api.h')));
    if (!include) {
      console.warn('RelAtlas 原子文件交换未构建：找不到 Node-API 头文件。保留既有写入方式。');
    } else {
      mkdirSync(path.dirname(output), { recursive: true });
      const candidate = `${output}.${randomUUID()}.tmp`;
      try {
        const result = spawnSync(process.env.CC || 'cc', [
          '-std=c11', '-shared', '-fPIC', '-O2', '-Wall', '-Wextra', '-Werror',
          '-I', include, source, '-o', candidate,
        ], { stdio: 'inherit' });
        if (result.error?.code === 'ENOENT') {
          console.warn('RelAtlas 原子文件交换未构建：未安装 C 编译器。保留既有写入方式。');
        } else if (result.error || result.status !== 0) {
          throw result.error ?? new Error('RelAtlas 原子文件交换编译失败');
        } else {
          renameSync(candidate, output);
        }
      } finally {
        rmSync(candidate, { force: true });
      }
    }
  }
}
