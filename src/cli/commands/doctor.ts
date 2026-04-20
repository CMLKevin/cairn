import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { c, defaultPaths, resolveEmbedder, withEngine } from "../ctx.ts";

export async function cmdDoctor(_args: string[]) {
  const paths = defaultPaths();
  console.log(c.head("cairn doctor"));
  console.log(`  cairn version: 0.1.0`);
  console.log(`  db:         ${existsSync(paths.dbPath) ? c.ok(paths.dbPath) : c.warn("not yet — run cairn init")}`);
  console.log(`  vault:      ${existsSync(paths.vaultDir) ? c.ok(paths.vaultDir) : c.warn("missing")}`);
  console.log(`  keys:       ${existsSync(paths.keysDir) ? c.ok(paths.keysDir) : c.warn("missing")}`);
  const emb = resolveEmbedder();
  console.log(
    `  embedder:   ${
      emb.provider === "openai" ? c.ok(`openai (${emb.model})`) : c.warn("not configured (set OPENAI_API_KEY)")
    }`,
  );

  // Detect agent runtimes.
  const home = homedir();
  const candidates: Array<[string, string]> = [
    ["claude-code", join(home, ".claude", "mcp_config.json")],
    ["cursor", join(process.cwd(), ".cursor", "mcp.json")],
    ["openclaw", join(home, ".openclaw", "mcp.json")],
    ["hermes", join(home, ".hermes", "mcp.json")],
  ];
  console.log("");
  console.log(c.head("  runtimes detected:"));
  for (const [rt, p] of candidates) {
    console.log(`    ${existsSync(p) ? c.ok(rt) : c.dim(`${rt} (no config at ${p})`)}`);
  }

  if (existsSync(paths.dbPath)) {
    console.log("");
    console.log(c.head("  data:"));
    await withEngine(async (e) => {
      const s = await e.stats();
      const h = await e.health();
      console.log(
        `    threads ${s.threads.total} (${s.threads.open} open), commitments ${s.commitments.pending} pending / ${s.commitments.overdue} overdue`,
      );
      console.log(
        `    people ${s.people}, artifacts ${s.artifacts}, vault ${s.vaultItems}, ledger ${s.ledgerEntries}`,
      );
      console.log(`    schema v${h.schemaVersion}, fts=${h.ftsEnabled}, vector=${h.vectorEnabled}`);
      if (h.issues.length) {
        console.log(c.dim("  notes:"));
        for (const i of h.issues) console.log(c.dim(`    • ${i}`));
      }
    });
  }
}
