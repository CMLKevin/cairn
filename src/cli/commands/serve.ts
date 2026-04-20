import { serve } from "../../mcp/server.ts";

export async function cmdServe(_args: string[]) {
  // The MCP server binds to stdio. We do not print to stdout — that's the MCP channel.
  await serve({});
}
