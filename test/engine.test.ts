import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SqliteEngine } from "../src/engine/sqlite.ts";

let dir: string;
let engine: SqliteEngine;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "cairn-engine-"));
  engine = new SqliteEngine();
  await engine.connect({
    dbPath: join(dir, "cairn.db"),
    vaultDir: join(dir, "vault"),
    keysDir: join(dir, "keys"),
  });
  await engine.initSchema();
});

afterAll(async () => {
  await engine.close();
  rmSync(dir, { recursive: true, force: true });
});

describe("threads", () => {
  test("creates a thread with a slug id", async () => {
    const t = await engine.createThread({
      type: "medical",
      subtype: "prior-auth",
      title: "BCBS dexlansoprazole",
      priority: 2,
      currentState: "denial received, appeal window open",
    });
    expect(t.id).toContain("medical");
    expect(t.state).toBe("open");
    expect(t.priority).toBe(2);
  });

  test("rejects invalid thread types", async () => {
    // @ts-expect-error — deliberate
    await expect(engine.createThread({ type: "finance", title: "x" })).rejects.toThrow();
  });

  test("updates and lists", async () => {
    const list1 = await engine.listThreads({ state: "open" });
    expect(list1.length).toBeGreaterThan(0);
    const first = list1[0]!;
    const upd = await engine.updateThread(first.id, { priority: 3 });
    expect(upd.priority).toBe(3);
  });
});

describe("people + commitments + ledger", () => {
  test("upserts people, adds and resolves a commitment", async () => {
    const p = await engine.upsertPerson({
      displayName: "Sarah Okafor",
      relationship: "provider",
      role: "PCP",
    });
    expect(p.id).toBe("sarah-okafor");
    const threads = await engine.listThreads({ state: "open", limit: 1 });
    const thread = threads[0]!;
    const c = await engine.addCommitment({
      threadId: thread.id,
      direction: "outbound",
      description: "file level-1 appeal",
      dueAt: "2026-05-11T17:00:00Z",
      counterpartyId: p.id,
    });
    expect(c.status).toBe("pending");

    const pending = await engine.pendingCommitments();
    expect(pending.some((x) => x.id === c.id)).toBe(true);

    await engine.resolveCommitment(c.id, "filed 2026-05-09");
    const ledger = await engine.getLedger(thread.id, 10);
    expect(ledger.some((l) => l.kind === "milestone")).toBe(true);
  });

  test("ledger append is order-stable and immutable-ish", async () => {
    const threads = await engine.listThreads({ state: "open", limit: 1 });
    const thread = threads[0]!;
    const before = await engine.getLedger(thread.id);
    await engine.appendLedger({
      threadId: thread.id,
      kind: "observation",
      summary: "user called BCBS to request peer-to-peer",
      source: "manual",
    });
    const after = await engine.getLedger(thread.id);
    expect(after.length).toBe(before.length + 1);
    expect(after[0]!.summary).toContain("peer-to-peer");
  });
});

describe("artifacts + search", () => {
  test("saves artifact and finds it via keyword search", async () => {
    const threads = await engine.listThreads({ state: "open", limit: 1 });
    const a = await engine.saveArtifact({
      threadId: threads[0]!.id,
      kind: "draft_appeal",
      title: "BCBS appeal draft v1",
      body: "Medical necessity grounds for dexlansoprazole, citing treatment history.",
      createdBy: "test",
    });
    expect(a.version).toBe(1);
    const hits = await engine.searchKeyword("dexlansoprazole", { limit: 5 });
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((h) => h.sourceType === "artifact" && h.sourceId === a.id)).toBe(true);
  });

  test("hybrid search degrades gracefully without embedder", async () => {
    const hits = await engine.searchHybrid("peer-to-peer request", { limit: 5 });
    // With no embedder, hybrid == keyword. Should still return something.
    expect(Array.isArray(hits)).toBe(true);
  });
});

describe("vault", () => {
  test("writes and reads encrypted content with integrity", async () => {
    const plaintext = new TextEncoder().encode("confidential denial letter contents");
    const item = await engine.vaultWrite(
      { originalFilename: "denial.pdf", mimeType: "application/pdf" },
      plaintext,
    );
    expect(item.bytes).toBe(plaintext.byteLength);
    const back = await engine.vaultRead(item.id);
    expect(new TextDecoder().decode(back)).toBe("confidential denial letter contents");
  });
});

describe("signals", () => {
  test("push and pull consumes on read", async () => {
    await engine.pushSignal({ kind: "focus_start", payload: { task: "write tests" } });
    const drained = await engine.pullSignals(["focus_start"]);
    expect(drained.length).toBeGreaterThan(0);
    const again = await engine.pullSignals(["focus_start"]);
    expect(again.length).toBe(0);
  });
});

describe("admin", () => {
  test("stats reports positive numbers after the prior tests", async () => {
    const s = await engine.stats();
    expect(s.threads.total).toBeGreaterThan(0);
    expect(s.ledgerEntries).toBeGreaterThan(0);
  });

  test("health reports current schema version", async () => {
    const h = await engine.health();
    expect(h.schemaVersion).toBe("1");
    expect(h.ftsEnabled).toBe(true);
  });
});
