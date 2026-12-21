import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const client = new Client({ name: 'relatlas-smoke', version: '0.1.0' });
const transport = new StdioClientTransport({
  command: process.execPath,
  env: process.env.RELATLAS_API_URL ? { RELATLAS_API_URL: process.env.RELATLAS_API_URL } : undefined,
  args: [
    fileURLToPath(new URL('../../../node_modules/tsx/dist/cli.mjs', import.meta.url)),
    fileURLToPath(new URL('./index.ts', import.meta.url)),
  ],
});
try {
  await client.connect(transport);
  const tools = await client.listTools();
  assert.equal(tools.tools.length, 7);
  const result = await client.callTool({ name: 'list_projects', arguments: {} });
  assert.ok(!result.isError, JSON.stringify(result));
  const content = result.content as { type: string; text?: string }[];
  const { projects } = JSON.parse(content[0].text!);
  const global = await client.callTool({ name: 'get_global_graph', arguments: {} });
  assert.ok(!global.isError);
  if (projects.length) {
    const graph = await client.callTool({ name: 'get_project_graph', arguments: { projectId: projects[0].id } });
    assert.ok(!graph.isError);
    const note = await client.callTool({ name: 'read_note', arguments: { id: projects[0].id } });
    assert.ok(!note.isError);
  }
  console.log(`MCP smoke passed: ${tools.tools.length} tools, ${projects.length} projects; stdio discovery and HTTP-backed reads verified.`);
} finally { await client.close(); }
