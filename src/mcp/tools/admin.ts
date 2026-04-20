import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Engine } from "../../engine/engine.ts";
import { ok, err } from "./_reply.ts";

export function registerAdminTools(server: McpServer, engine: Engine) {
  server.tool("stats.get", "Counts + db size.", {}, async () => {
    try {
      return ok(await engine.stats());
    } catch (e) {
      return err(e);
    }
  });

  server.tool(
    "health.check",
    "Schema + FTS + vector + vault availability.",
    {},
    async () => {
      try {
        return ok(await engine.health());
      } catch (e) {
        return err(e);
      }
    },
  );
}
