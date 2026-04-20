import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SqliteEngine } from "../src/engine/sqlite.ts";
import { buildServer } from "../src/mcp/server.ts";

let dir: string;
let engine: SqliteEngine;
let registered: Record<string, any>;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "cairn-mcp-"));
  engine = new SqliteEngine();
  await engine.connect({
    dbPath: join(dir, "cairn.db"),
    vaultDir: join(dir, "vault"),
    keysDir: join(dir, "keys"),
  });
  await engine.initSchema();
  const server = await buildServer(engine);
  registered = (server as any)._registeredTools ?? {};
});

afterAll(async () => {
  await engine.close();
  rmSync(dir, { recursive: true, force: true });
});

async function call(name: string, args: Record<string, unknown> = {}): Promise<any> {
  const tool = registered[name];
  if (!tool) throw new Error(`tool not registered: ${name}`);
  // The MCP SDK stores the handler on .callback in 1.x.
  const handler = tool.callback ?? tool.handler ?? tool.cb;
  if (!handler) throw new Error(`no handler on ${name}`);
  return handler(args, {});
}

describe("MCP tools", () => {
  test("expected tools are registered", () => {
    const names = Object.keys(registered);
    const mustExist = [
      "thread.create",
      "thread.get",
      "thread.list",
      "thread.close",
      "person.upsert",
      "commitment.add",
      "commitment.pending",
      "ledger.append",
      "ledger.get",
      "artifact.save",
      "artifact.list",
      "vault.write",
      "vault.list",
      "recall.hybrid",
      "recall.keyword",
      "signal.push",
      "signal.pull",
      "stats.get",
      "health.check",
    ];
    for (const m of mustExist) {
      expect(names, `expected ${m} to be registered`).toContain(m);
    }
  });

  test("thread.create + thread.get roundtrip via MCP", async () => {
    const created = await call("thread.create", {
      type: "work",
      subtype: "project",
      title: "MCP roundtrip test",
    });
    const id = JSON.parse(created.content[0].text).id;
    const got = await call("thread.get", { id });
    const payload = JSON.parse(got.content[0].text);
    expect(payload.id).toBe(id);
    expect(payload.title).toBe("MCP roundtrip test");
  });

  test("stats.get returns a Stats shape", async () => {
    const r = await call("stats.get", {});
    const p = JSON.parse(r.content[0].text);
    expect(p).toHaveProperty("threads");
    expect(p).toHaveProperty("commitments");
    expect(p).toHaveProperty("ledgerEntries");
  });
});
