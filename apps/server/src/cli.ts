import './config';

const [command = 'status', ...args] = process.argv.slice(2);
const base = process.env.RELATLAS_API_URL || `http://127.0.0.1:${process.env.RELATLAS_PORT || 4310}`;
const routes: Record<string, string> = {
  status: '/status', projects: '/projects', global: '/graphs/global',
  classic: `/graphs/classic?projectId=${encodeURIComponent(args[0] || '')}`,
  geographic: `/graphs/geographic${args[0] ? `?projectId=${encodeURIComponent(args[0])}` : ''}`,
  read: `/nodes/${encodeURIComponent(args[0] || '')}`,
  search: `/search?q=${encodeURIComponent(args.join(' '))}`,
};
if (!routes[command]) { console.error('用法：npm run cli -- status|projects|global|classic <projectId>|geographic [projectId]|read <id>|search <关键词>'); process.exitCode = 1; }
else {
  try {
    const response = await fetch(`${base}/api/v1${routes[command]}`, { signal: AbortSignal.timeout(10_000) });
    const data = await response.json();
    console.log(JSON.stringify(data, null, 2));
    if (!response.ok) process.exitCode = 1;
  } catch (error) { console.error('无法连接 RelAtlas，请先启动服务。', error instanceof Error ? error.message : error); process.exitCode = 1; }
}
