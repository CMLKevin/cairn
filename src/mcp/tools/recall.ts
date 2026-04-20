import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { Engine } from "../../engine/engine.ts";
import { ok, err } from "./_reply.ts";

const sourceTypes = z.array(z.enum(["thread", "person", "artifact", "ledger"])).optional();

export function registerRecallTools(server: McpServer, engine: Engine) {
  server.tool(
    "recall.keyword",
    "Keyword-only (FTS5) search. Always local, no network.",
    { q: z.string().min(1), sourceTypes, limit: z.number().int().positive().optional() },
    async (a) => {
      try {
        return ok(await engine.searchKeyword(a.q, a));
      } catch (e) {
        return err(e);
      }
    },
  );

  server.tool(
    "recall.vector",
    "Vector-only search. Requires embedder; returns [] if not configured.",
    { q: z.string().min(1), sourceTypes, limit: z.number().int().positive().optional() },
    async (a) => {
      try {
        return ok(await engine.searchVector(a.q, a));
      } catch (e) {
        return err(e);
      }
    },
  );

  server.tool(
    "recall.hybrid",
    "Hybrid search (FTS5 + vector, fused with RRF). Default for open-ended queries.",
    { q: z.string().min(1), sourceTypes, limit: z.number().int().positive().optional() },
    async (a) => {
      try {
        return ok(await engine.searchHybrid(a.q, a));
      } catch (e) {
        return err(e);
      }
    },
  );
}
