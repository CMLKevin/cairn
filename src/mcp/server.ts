// Cairn MCP server — stdio transport only by default.
// Spawned by the agent runtime (Claude Code, Cursor, OpenClaw, Hermes).
// Every tool input is Zod-validated. No string interpolation into SQL or shell.
// See SECURITY.md for the stated threat model.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { homedir } from "node:os";
import { join } from "node:path";
import { readFileSync } from "node:fs";

import type { Engine } from "../engine/engine.ts";
import { SqliteEngine } from "../engine/sqlite.ts";
import { registerThreadTools } from "./tools/thread.ts";
import { registerPersonTools } from "./tools/person.ts";
import { registerCommitmentTools } from "./tools/commitment.ts";
import { registerLedgerTools } from "./tools/ledger.ts";
import { registerArtifactTools } from "./tools/artifact.ts";
import { registerVaultTools } from "./tools/vault.ts";
import { registerRecallTools } from "./tools/recall.ts";
import { registerSignalTools } from "./tools/signal.ts";
import { registerAdminTools } from "./tools/admin.ts";

export interface ServeOpts {
  dbPath?: string;
  vaultDir?: string;
  keysDir?: string;
}

export async function buildServer(engine: Engine): Promise<McpServer> {
  const server = new McpServer(
    {
      name: "cairn",
      version: readVersion(),
    },
    {
      capabilities: { tools: {} },
    },
  );
  registerThreadTools(server, engine);
  registerPersonTools(server, engine);
  registerCommitmentTools(server, engine);
  registerLedgerTools(server, engine);
  registerArtifactTools(server, engine);
  registerVaultTools(server, engine);
  registerRecallTools(server, engine);
  registerSignalTools(server, engine);
  registerAdminTools(server, engine);
  return server;
}

export async function serve(opts: ServeOpts = {}): Promise<void> {
  const home = homedir();
  const dbPath = opts.dbPath ?? process.env.CAIRN_DB ?? join(home, ".cairn", "cairn.db");
  const vaultDir = opts.vaultDir ?? process.env.CAIRN_VAULT ?? join(home, ".cairn", "vault");
  const keysDir = opts.keysDir ?? process.env.CAIRN_KEYS ?? join(home, ".cairn", "keys");

  const engine = new SqliteEngine();
  await engine.connect({
    dbPath,
    vaultDir,
    keysDir,
    embedder: resolveEmbedder(),
  });
  await engine.initSchema();

  // Startup audit line to stderr (stdout is reserved for MCP transport).
  process.stderr.write(
    `${JSON.stringify({
      event: "cairn.serve.start",
      version: readVersion(),
      pid: process.pid,
      dbPath,
      vaultDir,
    })}\n`,
  );

  const server = await buildServer(engine);
  const transport = new StdioServerTransport();

  process.on("SIGTERM", async () => {
    await engine.close();
    process.exit(0);
  });
  process.on("SIGINT", async () => {
    await engine.close();
    process.exit(0);
  });

  await server.connect(transport);
}

function readVersion(): string {
  try {
    return readFileSync(join(__dirname, "..", "..", "VERSION"), "utf8").trim();
  } catch {
    return "0.1.0";
  }
}

function resolveEmbedder() {
  const openai = process.env.OPENAI_API_KEY;
  if (openai) {
    return {
      provider: "openai" as const,
      apiKey: openai,
      model: process.env.CAIRN_EMBED_MODEL ?? "text-embedding-3-small",
      dim: Number(process.env.CAIRN_EMBED_DIM ?? 1536),
    };
  }
  return { provider: "none" as const };
}
