import { existsSync, mkdirSync, statSync } from "node:fs";
import { dirname } from "node:path";
import { SqliteEngine } from "../../engine/sqlite.ts";
import { c, defaultPaths, parseFlags, resolveEmbedder } from "../ctx.ts";

export async function cmdInit(args: string[]) {
  const { flags } = parseFlags(args);
  const paths = defaultPaths();

  mkdirSync(dirname(paths.dbPath), { recursive: true });
  const dbExisted = existsSync(paths.dbPath);

  const engine = new SqliteEngine();
  await engine.connect({
    dbPath: paths.dbPath,
    vaultDir: paths.vaultDir,
    keysDir: paths.keysDir,
    embedder: resolveEmbedder(),
  });
  await engine.initSchema();
  const st = statSync(paths.dbPath);
  await engine.close();

  console.log(c.head("cairn init"));
  console.log(`  ${c.accent(paths.dbPath)}  ${dbExisted ? c.dim("(already existed)") : c.ok("(created)")} — ${Math.ceil(st.size / 1024)} KB`);
  console.log(`  ${c.accent(paths.vaultDir)}/  ${c.dim("(encrypted file storage, mode 0700)")}`);
  console.log(`  ${c.accent(paths.keysDir)}/  ${c.dim("(vault key, mode 0600)")}`);
  const embedder = resolveEmbedder();
  if (embedder.provider === "openai") {
    console.log(`  embedder: ${c.ok("openai")} (${embedder.model})`);
  } else {
    console.log(
      `  embedder: ${c.warn("not configured")} — set OPENAI_API_KEY for hybrid search. Keyword-only works without it.`,
    );
  }
  if (flags.quiet) return;
  console.log("");
  console.log(c.dim("Next:"));
  console.log(c.dim("  cairn install-skills       # register MCP + symlink skills"));
  console.log(c.dim("  cairn triage               # empty until you add threads"));
}
