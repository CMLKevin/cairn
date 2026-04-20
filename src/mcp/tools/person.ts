import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { Engine } from "../../engine/engine.ts";
import { ok, err } from "./_reply.ts";

export function registerPersonTools(server: McpServer, engine: Engine) {
  server.tool(
    "person.upsert",
    "Create or update a person. Idempotent on id.",
    {
      id: z.string().optional(),
      displayName: z.string().min(1),
      relationship: z.string().optional(),
      role: z.string().optional(),
      toneProfile: z.record(z.unknown()).optional(),
      contactChannels: z.record(z.unknown()).optional(),
      notes: z.string().optional(),
      frontmatter: z.record(z.unknown()).optional(),
    },
    async (a) => {
      try {
        return ok(await engine.upsertPerson(a));
      } catch (e) {
        return err(e);
      }
    },
  );

  server.tool(
    "person.get",
    "Fetch a person by id.",
    { id: z.string() },
    async ({ id }) => {
      try {
        const p = await engine.getPerson(id);
        return p ? ok(p) : err(`person not found: ${id}`);
      } catch (e) {
        return err(e);
      }
    },
  );

  server.tool(
    "person.list",
    "List people with optional filter.",
    {
      relationship: z.string().optional(),
      q: z.string().optional(),
      limit: z.number().int().positive().optional(),
    },
    async (a) => {
      try {
        return ok(await engine.listPeople(a));
      } catch (e) {
        return err(e);
      }
    },
  );
}
