// Shared CLI helpers: engine connection, arg parsing, formatting.

import { homedir } from "node:os";
import { join } from "node:path";
import pc from "picocolors";
import { SqliteEngine } from "../engine/sqlite.ts";

export function defaultPaths() {
  const home = homedir();
  return {
    dbPath: process.env.CAIRN_DB ?? join(home, ".cairn", "cairn.db"),
    vaultDir: process.env.CAIRN_VAULT ?? join(home, ".cairn", "vault"),
    keysDir: process.env.CAIRN_KEYS ?? join(home, ".cairn", "keys"),
    cairnHome: process.env.CAIRN_HOME ?? join(home, ".cairn"),
  };
}

export function resolveEmbedder() {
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

export async function withEngine<T>(fn: (engine: SqliteEngine) => Promise<T>): Promise<T> {
  const paths = defaultPaths();
  const engine = new SqliteEngine();
  await engine.connect({
    dbPath: paths.dbPath,
    vaultDir: paths.vaultDir,
    keysDir: paths.keysDir,
    embedder: resolveEmbedder(),
  });
  await engine.initSchema();
  try {
    return await fn(engine);
  } finally {
    await engine.close();
  }
}

export type ArgMap = Record<string, string | boolean>;

export function parseFlags(args: string[]): { positional: string[]; flags: ArgMap } {
  const positional: string[] = [];
  const flags: ArgMap = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!;
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const eq = key.indexOf("=");
      if (eq >= 0) {
        flags[key.slice(0, eq)] = key.slice(eq + 1);
      } else {
        const next = args[i + 1];
        if (next === undefined || next.startsWith("--")) {
          flags[key] = true;
        } else {
          flags[key] = next;
          i++;
        }
      }
    } else {
      positional.push(a);
    }
  }
  return { positional, flags };
}

export const c = {
  head: (s: string) => pc.bold(s),
  dim: (s: string) => pc.gray(s),
  warn: (s: string) => pc.yellow(s),
  bad: (s: string) => pc.red(s),
  ok: (s: string) => pc.green(s),
  accent: (s: string) => pc.cyan(s),
};

export function humanDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().slice(0, 10);
}

export function printJson(v: unknown) {
  console.log(JSON.stringify(v, null, 2));
}
