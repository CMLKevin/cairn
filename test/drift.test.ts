// Drift test: every registered MCP tool has a corresponding CLI path, and vice versa.
// If this fails, the fix is either (a) add the missing surface, or (b) document
// the asymmetry in DECISIONS.md and update this test's allowlist.

import { describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SqliteEngine } from "../src/engine/sqlite.ts";
import { buildServer } from "../src/mcp/server.ts";

const CLI_SURFACE: Record<string, string[]> = {
  // top-level command -> list of MCP tool names it can reach
  "thread create": ["thread.create"],
  "thread get": ["thread.get"],
  "thread list": ["thread.list"],
  "thread close": ["thread.close"],
  "thread update": ["thread.update"],
  "thread search": ["thread.search"],
  "person add": ["person.upsert"],
  "person list": ["person.list"],
  "person show": ["person.get"],
  "commit add": ["commitment.add"],
  "commit resolve": ["commitment.resolve"],
  "commit pending": ["commitment.pending"],
  recall: ["recall.hybrid", "recall.keyword", "recall.vector"],
  draft: ["artifact.save", "artifact.get", "artifact.list"],
  triage: ["commitment.pending", "thread.list", "ledger.get", "artifact.list"],
  prep: ["thread.get", "ledger.get", "person.get", "artifact.list", "recall.hybrid"],
  import: ["thread.create"],
  stats: ["stats.get"],
  health: ["health.check"],
  // The following MCP tools are only orchestrated by agents + skills:
  "__skill_only__": [
    "ledger.append",
    "signal.push",
    "signal.pull",
    "vault.write",
    "vault.read",
    "vault.list",
  ],
};

describe("drift: MCP <-> CLI", () => {
  test("every MCP tool is reachable from CLI or explicitly marked skill-only", async () => {
    const dir = mkdtempSync(join(tmpdir(), "cairn-drift-"));
    const engine = new SqliteEngine();
    await engine.connect({
      dbPath: join(dir, "cairn.db"),
      vaultDir: join(dir, "vault"),
      keysDir: join(dir, "keys"),
    });
    await engine.initSchema();
    const server = await buildServer(engine);
    const registered: Record<string, unknown> = (server as any)._registeredTools ?? {};
    const names = new Set(Object.keys(registered));

    const covered = new Set<string>();
    for (const tools of Object.values(CLI_SURFACE)) for (const t of tools) covered.add(t);

    const missing: string[] = [];
    for (const name of names) {
      if (!covered.has(name)) missing.push(name);
    }
    await engine.close();
    rmSync(dir, { recursive: true, force: true });

    expect(
      missing,
      `MCP tools with no CLI or documented skill-only surface: ${missing.join(", ")}`,
    ).toEqual([]);
  });

  test("every CLI entry references a real MCP tool", async () => {
    const dir = mkdtempSync(join(tmpdir(), "cairn-drift2-"));
    const engine = new SqliteEngine();
    await engine.connect({
      dbPath: join(dir, "cairn.db"),
      vaultDir: join(dir, "vault"),
      keysDir: join(dir, "keys"),
    });
    await engine.initSchema();
    const server = await buildServer(engine);
    const registered: Record<string, unknown> = (server as any)._registeredTools ?? {};
    const names = new Set(Object.keys(registered));
    const bogus: string[] = [];
    for (const [cliName, tools] of Object.entries(CLI_SURFACE)) {
      if (cliName === "__skill_only__") continue;
      for (const t of tools) {
        if (!names.has(t)) bogus.push(`${cliName} -> ${t}`);
      }
    }
    await engine.close();
    rmSync(dir, { recursive: true, force: true });
    expect(bogus, `CLI references non-existent MCP tools: ${bogus.join(", ")}`).toEqual([]);
  });
});
