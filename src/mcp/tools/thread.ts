import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { Engine } from "../../engine/engine.ts";
import { ok, err } from "./_reply.ts";

const threadType = z.enum([
  "medical",
  "work",
  "legal",
  "financial",
  "personal",
  "creative",
  "other",
]);
const threadState = z.enum(["open", "blocked", "done", "archived"]);

export function registerThreadTools(server: McpServer, engine: Engine) {
  server.tool(
    "thread.create",
    "Create a new thread. Use when the user describes a new situation to track.",
    {
      id: z.string().optional(),
      type: threadType,
      subtype: z.string().optional(),
      title: z.string().min(1),
      state: threadState.optional(),
      currentState: z.string().optional(),
      priority: z.number().int().min(0).max(3).optional(),
      frontmatter: z.record(z.unknown()).optional(),
    },
    async (a) => {
      try {
        const t = await engine.createThread(a);
        return ok(t);
      } catch (e) {
        return err(e);
      }
    },
  );

  server.tool(
    "thread.get",
    "Fetch a thread by id.",
    { id: z.string() },
    async ({ id }) => {
      try {
        const t = await engine.getThread(id);
        return t ? ok(t) : err(`thread not found: ${id}`);
      } catch (e) {
        return err(e);
      }
    },
  );

  server.tool(
    "thread.update",
    "Patch a thread. Omit fields to leave them unchanged.",
    {
      id: z.string(),
      type: threadType.optional(),
      subtype: z.string().optional(),
      title: z.string().optional(),
      state: threadState.optional(),
      currentState: z.string().optional(),
      priority: z.number().int().min(0).max(3).optional(),
      frontmatter: z.record(z.unknown()).optional(),
    },
    async ({ id, ...patch }) => {
      try {
        return ok(await engine.updateThread(id, patch));
      } catch (e) {
        return err(e);
      }
    },
  );

  server.tool(
    "thread.close",
    "Close a thread. Optional note is appended to the ledger.",
    { id: z.string(), note: z.string().optional() },
    async ({ id, note }) => {
      try {
        await engine.closeThread(id, note);
        return ok({ closed: id });
      } catch (e) {
        return err(e);
      }
    },
  );

  server.tool(
    "thread.list",
    "List threads with optional filter.",
    {
      state: z.union([threadState, z.array(threadState)]).optional(),
      type: threadType.optional(),
      subtype: z.string().optional(),
      priorityMin: z.number().int().min(0).max(3).optional(),
      updatedSince: z.string().optional(),
      limit: z.number().int().positive().optional(),
    },
    async (a) => {
      try {
        return ok(await engine.listThreads(a));
      } catch (e) {
        return err(e);
      }
    },
  );

  server.tool(
    "thread.search",
    "Hybrid search scoped to threads only.",
    { q: z.string().min(1), limit: z.number().int().positive().optional() },
    async ({ q, limit }) => {
      try {
        return ok(await engine.searchHybrid(q, { sourceTypes: ["thread"], limit }));
      } catch (e) {
        return err(e);
      }
    },
  );
}
