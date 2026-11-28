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
