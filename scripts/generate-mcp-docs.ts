#!/usr/bin/env bun
// Introspect the registered MCP tools and regenerate docs/mcp-tools.md.
// We instantiate the server against an in-memory engine, read the registered
// tools, and write the reference.

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import { SqliteEngine } from "../src/engine/sqlite.ts";
import { buildServer } from "../src/mcp/server.ts";

const tmp = join(tmpdir(), `cairn-docgen-${randomUUID().slice(0, 8)}`);
const engine = new SqliteEngine();
await engine.connect({
  dbPath: join(tmp, "cairn.db"),
  vaultDir: join(tmp, "vault"),
  keysDir: join(tmp, "keys"),
});
await engine.initSchema();

const server = await buildServer(engine);
// The MCP SDK exposes registered tools via _registeredTools (stable across 1.x).
const registered: Record<string, any> = (server as any)._registeredTools ?? {};
const names = Object.keys(registered).sort();

let md = `# MCP tools\n\nAuto-generated — \`bun run generate-mcp-docs\`.\n\n`;
md += `The Cairn MCP server exposes ${names.length} tools over stdio. Every tool is defined with a Zod schema and every input passes through \`src/engine/validate.ts\` before touching the engine.\n\n`;

const groups = new Map<string, string[]>();
for (const n of names) {
  const [group] = n.split(".");
  if (!group) continue;
  groups.set(group, [...(groups.get(group) ?? []), n]);
}

for (const [group, tools] of [...groups.entries()].sort()) {
  md += `## ${group}\n\n`;
  for (const t of tools) {
    const entry = registered[t];
    const description = entry?.description ?? "";
    md += `### \`${t}\`\n\n${description}\n\n`;
  }
}

const outPath = join(__dirname, "..", "docs", "mcp-tools.md");
writeFileSync(outPath, md);
console.log(`wrote ${outPath} — ${names.length} tools`);
await engine.close();
