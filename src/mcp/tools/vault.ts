import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { Engine } from "../../engine/engine.ts";
import { ok, err } from "./_reply.ts";

export function registerVaultTools(server: McpServer, engine: Engine) {
  server.tool(
    "vault.write",
    "Write a file to the encrypted vault. Bytes are base64-encoded in the call.",
    {
      id: z.string().optional(),
      threadId: z.string().optional(),
      originalFilename: z.string().min(1),
      mimeType: z.string().optional(),
      notes: z.string().optional(),
      bytesBase64: z.string().min(1),
    },
    async ({ bytesBase64, ...rest }) => {
      try {
        const buf = Buffer.from(bytesBase64, "base64");
        return ok(await engine.vaultWrite(rest, new Uint8Array(buf)));
      } catch (e) {
        return err(e);
      }
    },
  );

  server.tool(
    "vault.read",
    "Read a file from the vault. Returns base64-encoded bytes and a preview.",
    { id: z.string() },
    async ({ id }) => {
      try {
        const bytes = await engine.vaultRead(id);
        const buf = Buffer.from(bytes);
        const preview =
          buf.length > 512 ? buf.subarray(0, 512).toString("utf8") : buf.toString("utf8");
        return ok({
          id,
          bytesBase64: buf.toString("base64"),
          bytes: buf.length,
          previewUtf8: preview,
        });
      } catch (e) {
        return err(e);
      }
    },
  );

  server.tool(
    "vault.list",
    "List vault items, optionally scoped to one thread.",
    { threadId: z.string().optional() },
    async ({ threadId }) => {
      try {
        return ok(await engine.vaultList(threadId));
      } catch (e) {
        return err(e);
      }
    },
  );
}
