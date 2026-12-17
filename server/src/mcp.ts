import { pathToFileURL } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CAMPUS_TOOLS, type AnyTool } from './campusTools.js';
import { createCampusState } from './campusData.js';
import type { CampusState } from './types.js';

/**
 * The custom TIFFY Campus MCP server. It exposes the 10 campus tools listed in
 * the product spec with zod-validated inputs and structuredContent outputs.
 * The campus state is passed in so the same builder can be used over stdio
 * (src/mcp.ts entry) and over Streamable HTTP (mounted at /mcp in src/index.ts).
 */
export function buildCampusMcpServer(getState: () => CampusState): McpServer {
  const server = new McpServer({ name: 'tiffy-campus-mcp', version: '1.0.0' });

  for (const tool of CAMPUS_TOOLS as AnyTool[]) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: `${tool.description} (Simulated campus dataset for the Tiffy demo; outputs include simulated: true.)`,
        inputSchema: tool.inputSchema,
        outputSchema: tool.outputSchema as never,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args: unknown) => {
        try {
          const output = tool.run(getState(), args);
          return {
            content: [{ type: 'text' as const, text: JSON.stringify(output) }],
            structuredContent: output,
          };
        } catch (err) {
          return {
            isError: true,
            content: [{ type: 'text' as const, text: err instanceof Error ? err.message : 'Tool failed' }],
          };
        }
      },
    );
  }

  return server;
}

async function main() {
  // stdio transport: stdout is reserved for MCP messages, diagnostics go to stderr.
  const state = createCampusState();
  const server = buildCampusMcpServer(() => state);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  process.stderr.write('tiffy-campus-mcp ready over stdio (10 tools, simulated campus data)\n');
}

const isEntry = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isEntry) {
  main().catch((err) => {
    process.stderr.write(`tiffy-campus-mcp failed: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
  });
}
