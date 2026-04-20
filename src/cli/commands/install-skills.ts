import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { registerAll, registerOne, type Runtime } from "../../mcp/register.ts";
import { c, parseFlags } from "../ctx.ts";

export async function cmdInstallSkills(args: string[]) {
  const { flags } = parseFlags(args);
  const repoRoot = findRepoRoot();
  const serveCmd = resolveServeCommand(repoRoot);

  const runtime = (flags.runtime as Runtime | undefined) ?? undefined;
  const results = runtime ? [registerOne(runtime, { repoRoot, serveCmd })] : registerAll({ repoRoot, serveCmd });

  console.log(c.head("cairn install-skills"));
  for (const r of results) {
    const tag =
      r.action === "wrote"
        ? c.ok("wrote")
        : r.action === "already-present"
          ? c.dim("already-present")
          : c.warn("skipped");
    console.log(`  ${r.runtime.padEnd(16)} ${tag}  ${r.configPath}`);
    for (const n of r.notes) console.log(c.dim(`    • ${n}`));
  }
  console.log("");
  console.log(c.dim("serve command:"));
  console.log(c.dim(`  ${serveCmd.join(" ")}`));
}

function findRepoRoot(): string {
  // When running from source (dev), __dirname resolves inside src/.
  // When running from a bun-compiled binary, we fall back to cwd + skills/.
  let here: string;
  try {
    here = typeof __dirname !== "undefined" ? __dirname : dirname(fileURLToPath(import.meta.url));
  } catch {
    here = process.cwd();
  }
  // walk up to find a directory that contains skills/
  let cur = here;
  for (let i = 0; i < 6; i++) {
    if (existsSync(join(cur, "skills"))) return cur;
    cur = resolve(cur, "..");
  }
  return process.cwd();
}

function resolveServeCommand(repoRoot: string): string[] {
  // If a compiled binary exists, prefer it; otherwise point at bun running src.
  const compiled = join(repoRoot, "dist", "cairn");
  if (existsSync(compiled)) return [compiled, "serve"];
  return ["bun", "run", join(repoRoot, "src", "cli", "main.ts"), "serve"];
}
