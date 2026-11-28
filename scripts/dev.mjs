import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';

// Start both services in one process. No platform-specific shell or child-process launcher.
await import('../apps/server/src/index.ts');
const web = await createServer({
  root: fileURLToPath(new URL('../apps/web', import.meta.url)),
  configFile: fileURLToPath(new URL('../apps/web/vite.config.ts', import.meta.url)),
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
});
await web.listen();
web.printUrls();
process.once('SIGINT', () => void web.close());
process.once('SIGTERM', () => void web.close());
