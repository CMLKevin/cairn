import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SqliteEngine } from "../src/engine/sqlite.ts";

let dir: string;
let engine: SqliteEngine;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "cairn-search-"));
  engine = new SqliteEngine();
  await engine.connect({
    dbPath: join(dir, "cairn.db"),
    vaultDir: join(dir, "vault"),
    keysDir: join(dir, "keys"),
  });
  await engine.initSchema();

  const t = await engine.createThread({
    type: "work",
    subtype: "1on1",
    title: "Weekly 1:1 with Sarah Okafor",
    currentState: "Discussing promotion timeline and Q2 review criteria.",
  });
  await engine.appendLedger({
    threadId: t.id,
    kind: "decision",
    summary: "agreed to revisit promo timeline in two weeks",
    detail: "Sarah committed to drafting criteria; we sync 2026-05-05.",
  });
  await engine.saveArtifact({
    threadId: t.id,
    kind: "draft_email",
    title: "Promo criteria follow-up",
    body: "Sarah — recapping our agreement on the timeline.",
  });
});

afterAll(async () => {
  await engine.close();
  rmSync(dir, { recursive: true, force: true });
});

describe("keyword search", () => {
  test("finds across threads/ledger/artifacts", async () => {
    const hits = await engine.searchKeyword("promo timeline", { limit: 10 });
    expect(hits.length).toBeGreaterThan(0);
    const types = new Set(hits.map((h) => h.sourceType));
    expect(types.has("thread") || types.has("ledger") || types.has("artifact")).toBe(true);
  });

  test("empty query returns []", async () => {
    const hits = await engine.searchKeyword("   ");
    expect(hits).toEqual([]);
  });

  test("FTS special chars in query do not crash", async () => {
    const hits = await engine.searchKeyword(`sarah "okafor"`);
    expect(Array.isArray(hits)).toBe(true);
  });
});

describe("hybrid fallback", () => {
  test("without embedder, hybrid returns keyword hits ranked", async () => {
    const hits = await engine.searchHybrid("Sarah Okafor");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]!.score).toBeGreaterThan(0);
  });
});
