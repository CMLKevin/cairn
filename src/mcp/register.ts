// Register the cairn MCP server with common agent runtimes.
// Invoked by `cairn install-skills`. Detects Claude Code / Cursor / OpenClaw / Hermes
// and writes the appropriate config. Never writes over existing entries silently.

import { existsSync, mkdirSync, readFileSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";

export type Runtime = "claude-code" | "cursor" | "openclaw" | "hermes" | "managed-agents";

export interface RegisterResult {
  runtime: Runtime;
  configPath: string;
  skillsDir?: string;
  action: "wrote" | "already-present" | "skipped";
  notes: string[];
}

export function registerAll(opts: { repoRoot: string; serveCmd: string[] }): RegisterResult[] {
  const out: RegisterResult[] = [];
  for (const rt of ["claude-code", "cursor", "openclaw", "hermes", "managed-agents"] as Runtime[]) {
    try {
      out.push(registerOne(rt, opts));
    } catch (e) {
      out.push({
        runtime: rt,
        configPath: "",
        action: "skipped",
        notes: [`error: ${(e as Error).message}`],
      });
    }
  }
  return out;
}

export function registerOne(
  runtime: Runtime,
  opts: { repoRoot: string; serveCmd: string[] },
): RegisterResult {
  const home = homedir();
  const mcpEntry = {
    command: opts.serveCmd[0]!,
    args: opts.serveCmd.slice(1),
    env: {} as Record<string, string>,
  };

  if (runtime === "claude-code") {
    const cfgPath = join(home, ".claude", "mcp_config.json");
    const { action, notes } = upsertMcpServer(cfgPath, "cairn", mcpEntry);
    const skillsDir = join(home, ".claude", "skills");
    symlinkSkills(opts.repoRoot, skillsDir, notes);
    return { runtime, configPath: cfgPath, skillsDir, action, notes };
  }

  if (runtime === "cursor") {
    const cfgPath = join(process.cwd(), ".cursor", "mcp.json");
    const { action, notes } = upsertMcpServer(cfgPath, "cairn", mcpEntry);
    return { runtime, configPath: cfgPath, action, notes };
  }

  if (runtime === "openclaw") {
    const cfgPath = join(home, ".openclaw", "mcp.json");
    const { action, notes } = upsertMcpServer(cfgPath, "cairn", mcpEntry);
    const skillsDir = join(home, ".openclaw", "skills");
    symlinkSkills(opts.repoRoot, skillsDir, notes);
    return { runtime, configPath: cfgPath, skillsDir, action, notes };
  }

  if (runtime === "hermes") {
    const cfgPath = join(home, ".hermes", "mcp.json");
    const { action, notes } = upsertMcpServer(cfgPath, "cairn", mcpEntry);
    const skillsDir = join(home, ".hermes", "skills");
    symlinkSkills(opts.repoRoot, skillsDir, notes);
    return { runtime, configPath: cfgPath, skillsDir, action, notes };
  }

  // managed-agents: stub until the API is stable.
  return {
    runtime,
    configPath: "",
    action: "skipped",
    notes: ["Anthropic Managed Agents API not yet stable — see compat/managed-agents/STATUS.md"],
  };
}

function upsertMcpServer(
  cfgPath: string,
  name: string,
  entry: { command: string; args: string[]; env: Record<string, string> },
): { action: "wrote" | "already-present"; notes: string[] } {
  const notes: string[] = [];
  mkdirSync(dirname(cfgPath), { recursive: true });
  let cfg: any = { mcpServers: {} };
  if (existsSync(cfgPath)) {
    try {
      cfg = JSON.parse(readFileSync(cfgPath, "utf8"));
    } catch {
      notes.push(`existing ${cfgPath} is not valid JSON — backing up to ${cfgPath}.bak`);
      writeFileSync(`${cfgPath}.bak`, readFileSync(cfgPath));
      cfg = { mcpServers: {} };
    }
  }
  cfg.mcpServers ??= {};
  const prior = cfg.mcpServers[name];
  if (prior && JSON.stringify(prior) === JSON.stringify(entry)) {
    return { action: "already-present", notes };
  }
  cfg.mcpServers[name] = entry;
  writeFileSync(cfgPath, `${JSON.stringify(cfg, null, 2)}\n`);
  notes.push(`wrote mcpServers.${name} to ${cfgPath}`);
  return { action: "wrote", notes };
}

function symlinkSkills(repoRoot: string, skillsDir: string, notes: string[]) {
  mkdirSync(skillsDir, { recursive: true });
  const source = resolve(repoRoot, "skills");
  if (!existsSync(source)) {
    notes.push(`no skills/ directory in ${repoRoot} — skipping symlink`);
    return;
  }
  const { readdirSync } = require("node:fs") as typeof import("node:fs");
  for (const entry of readdirSync(source, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const linkPath = join(skillsDir, `cairn-${entry.name}`);
    const target = join(source, entry.name);
    try {
      if (existsSync(linkPath)) unlinkSync(linkPath);
      symlinkSync(target, linkPath, "dir");
      notes.push(`symlinked ${linkPath} -> ${target}`);
    } catch (e) {
      notes.push(`could not symlink ${linkPath}: ${(e as Error).message}`);
    }
  }
}
