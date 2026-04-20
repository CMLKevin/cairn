import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { Engine } from "../../engine/engine.ts";
import { ok, err } from "./_reply.ts";

const kind = z.enum([
  "event",
  "decision",
  "message_in",
  "message_out",
  "milestone",
  "observation",
  "flag",
]);

export function registerLedgerTools(server: McpServer, engine: Engine) {
  server.tool(
    "ledger.append",
    "Append to a thread's ledger. The ledger is append-only — this never edits.",
    {
      threadId: z.string(),
      at: z.string().optional(),
      kind,
      summary: z.string().min(1),
      detail: z.string().optional(),
      source: z.string().optional(),
      peopleIds: z.array(z.string()).optional(),
      artifactId: z.string().optional(),
      metadata: z.record(z.unknown()).optional(),
    },
    async (a) => {
      try {
        return ok(await engine.appendLedger(a));
      } catch (e) {
        return err(e);
      }
    },
  );

  server.tool(
    "ledger.get",
    "Read a thread's ledger, newest first.",
    { threadId: z.string(), limit: z.number().int().positive().optional() },
    async ({ threadId, limit }) => {
      try {
        return ok(await engine.getLedger(threadId, limit));
      } catch (e) {
        return err(e);
      }
    },
  );
}
