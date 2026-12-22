import { build } from 'esbuild';
import { copyFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

export default defineConfig(({ mode }) => {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const env = loadEnv(mode, root, 'RELATLAS_');
  return {
    plugins: [react(), {
      // One relative stylesheet works over both file: (launcher) and HTTP (workbench).
      name: 'local-fonts',
      async buildStart() {
        const outdir = join(root, 'apps/web/public/fonts');
        await build({
          entryPoints: [join(root, 'apps/web/src/fonts.css')], outdir,
          bundle: true, minify: true, loader: { '.woff2': 'file' },
        });
        const require = createRequire(import.meta.url);
        for (const name of ['inter', 'noto-sans-thai', 'noto-sans-jp', 'noto-sans-kr', 'noto-sans-sc', 'noto-sans-hk']) {
          await copyFile(require.resolve(`@fontsource-variable/${name}/LICENSE`), join(outdir, name + '-LICENSE.txt'));
        }
      },
    }, {
      name: 'prepare-globe-land',
      async buildStart() {
        await promisify(execFile)(process.execPath, ['--import', 'tsx', 'scripts/build-globe-land.mjs'], { cwd: root, windowsHide: true });
      },
    }, {
      name: 'local-precompressed-assets',
      apply: 'build',
      generateBundle: {
        order: 'post',
        handler(_options, bundle) {
          for (const file of Object.values(bundle)) {
            if (!/^assets\/.*\.(js|css|bin)$/.test(file.fileName)) continue;
            const source = file.type === 'chunk' ? file.code : file.source;
            this.emitFile({ type: 'asset', fileName: `${file.fileName}.gz`, source: gzipSync(source, { level: 9 }) });
          }
        },
      },
    }],
    server: { proxy: { '/api': `http://127.0.0.1:${process.env.RELATLAS_PORT || env.RELATLAS_PORT || 4310}` } },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            // Share the Three.js engine; leave view-specific addons and libraries lazy.
            // Grouping all graph libraries also pulls React into that chunk and makes it eager.
            groups: [{ name: 'three-core', test: /node_modules[/\\]three[/\\]build[/\\]/ }],
          },
        },
      },
    },
  };
});
