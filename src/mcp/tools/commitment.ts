import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { Engine } from "../../engine/engine.ts";
import { ok, err } from "./_reply.ts";

const direction = z.enum(["outbound", "inbound"]);
const status = z.enum(["pending", "resolved", "dropped", "overdue"]);

export function registerCommitmentTools(server: McpServer, engine: Engine) {
  server.tool(
    "commitment.add",
    "Add a commitment (I owe someone, or they owe me) to a thread.",
    {
      threadId: z.string(),
      direction,
      counterpartyId: z.string().optional(),
      description: z.string().min(1),
      dueAt: z.string().optional(),
    },
    async (a) => {
      try {
        return ok(await engine.addCommitment(a));
      } catch (e) {
        return err(e);
      }
    },
  );

  server.tool(
    "commitment.resolve",
    "Mark a commitment resolved. A milestone ledger entry is appended.",
    { id: z.string(), note: z.string().optional() },
    async ({ id, note }) => {
      try {
        await engine.resolveCommitment(id, note);
        return ok({ resolved: id });
      } catch (e) {
        return err(e);
      }
    },
  );

  server.tool(
    "commitment.pending",
    "List pending commitments, optionally filtered.",
    {
      threadId: z.string().optional(),
      direction: direction.optional(),
      status: status.optional(),
      overdueOnly: z.boolean().optional(),
      dueBefore: z.string().optional(),
      limit: z.number().int().positive().optional(),
    },
    async (a) => {
      try {
        return ok(await engine.pendingCommitments(a));
      } catch (e) {
        return err(e);
      }
    },
  );
}
