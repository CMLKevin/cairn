import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { Engine } from "../../engine/engine.ts";
import { ok, err } from "./_reply.ts";

export function registerArtifactTools(server: McpServer, engine: Engine) {
  server.tool(
    "artifact.save",
    "Save an artifact (draft email, appeal letter, brief, summary, outline).",
    {
      id: z.string().optional(),
      threadId: z.string().optional(),
      kind: z.string().min(1),
      title: z.string().min(1),
      body: z.string().min(1),
      createdBy: z.string().optional(),
      parentArtifactId: z.string().optional(),
    },
    async (a) => {
      try {
        return ok(await engine.saveArtifact(a));
      } catch (e) {
        return err(e);
      }
    },
  );

  server.tool(
    "artifact.get",
    "Fetch an artifact by id.",
    { id: z.string() },
    async ({ id }) => {
      try {
        const r = await engine.getArtifact(id);
        return r ? ok(r) : err(`artifact not found: ${id}`);
      } catch (e) {
        return err(e);
      }
    },
  );

  server.tool(
    "artifact.list",
    "List artifacts, optionally scoped to one thread.",
    { threadId: z.string().optional() },
    async ({ threadId }) => {
      try {
        return ok(await engine.listArtifacts(threadId));
      } catch (e) {
        return err(e);
      }
    },
  );
}
