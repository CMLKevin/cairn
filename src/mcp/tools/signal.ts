import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { Engine } from "../../engine/engine.ts";
import { ok, err } from "./_reply.ts";

export function registerSignalTools(server: McpServer, engine: Engine) {
  server.tool(
    "signal.push",
    "Push a signal (focus_start, focus_midpoint, focus_end, context_switch, overwhelm_hint, ...).",
    { kind: z.string().min(1), payload: z.record(z.unknown()).optional() },
    async (a) => {
      try {
        return ok(await engine.pushSignal(a));
      } catch (e) {
        return err(e);
      }
    },
  );

  server.tool(
    "signal.pull",
    "Drain unconsumed signals. Consumed on read.",
    {
      kinds: z.array(z.string()).optional(),
      sinceIso: z.string().optional(),
    },
    async ({ kinds, sinceIso }) => {
      try {
        const since = sinceIso ? new Date(sinceIso) : undefined;
        return ok(await engine.pullSignals(kinds, since));
      } catch (e) {
        return err(e);
      }
    },
  );
}
