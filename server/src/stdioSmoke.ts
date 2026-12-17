/**
 * Spawns the real stdio MCP entry (`node dist/mcp.js`) through the MCP SDK's
 * StdioClientTransport, the same way Cursor/Claude Desktop would launch it.
 * Requires `npm run build` first.
 */
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const here = dirname(fileURLToPath(import.meta.url));
const entry = join(here, '..', 'dist', 'mcp.js');

async function main() {
  process.stdout.write('\nTiffy stdio MCP smoke test\n');
  const transport = new StdioClientTransport({ command: process.execPath, args: [entry], stderr: 'pipe' });
  const client = new Client({ name: 'tiffy-stdio-smoke', version: '1.0.0' });
  await client.connect(transport);

  const server = client.getServerVersion();
  assert.ok(server && server.name === 'tiffy-campus-mcp', 'server name');
  process.stdout.write(`  ok  stdio server identifies as ${server?.name}@${server?.version}\n`);

  const tools = await client.listTools();
  const names = tools.tools.map((t) => t.name).sort();
  const expected = [
    'analyse_mess_feedback', 'get_campus_info', 'get_campus_pickup_points', 'get_hostel_info', 'get_meal_votes',
    'get_mess_menu', 'get_order_analytics', 'get_restaurant_capacity', 'predict_food_demand', 'recommend_meal_window',
  ];
  assert.deepEqual(names, expected, '10 expected tools');
  process.stdout.write('  ok  tools/list returns the 10 custom TIFFY tools over stdio\n');

  const result = (await client.callTool({ name: 'recommend_meal_window', arguments: {} })) as { structuredContent?: Record<string, unknown> };
  assert.equal(result.structuredContent?.meal, 'lunch');
  assert.equal(result.structuredContent?.status, 'open');
  assert.equal(result.structuredContent?.simulated, true);
  process.stdout.write('  ok  recommend_meal_window returns the open lunch window as structuredContent\n');

  await client.close();
  process.stdout.write('\nstdio MCP checks passed.\n');
}

main().catch((err) => {
  process.stderr.write(`\nSTDIO SMOKE FAILED: ${err instanceof Error ? err.stack : String(err)}\n`);
  process.exit(1);
});
