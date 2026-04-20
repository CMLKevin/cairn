// SqliteEngine — the default Cairn backend.
// Uses bun:sqlite (Database). We keep the API surface small and pure.
// Hybrid search lives in search.ts; we call through.

import { Database } from "bun:sqlite";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import type { Engine } from "./engine.ts";
import { type Embedder, makeEmbedder, embeddingToBlob } from "./embed.ts";
import { hybridSearch, keywordSearch, vectorSearch } from "./search.ts";
import type {
  Artifact,
  Commitment,
  CommitmentFilter,
  EngineConfig,
  Health,
  LedgerEntry,
  NewArtifact,
  NewCommitment,
  NewLedgerEntry,
  NewPerson,
  NewSignal,
  NewThread,
  NewVaultItem,
  Person,
  PersonFilter,
  SearchHit,
  SearchOpts,
  Signal,
  Stats,
  Thread,
  ThreadFilter,
  VaultItem,
} from "./types.ts";
import {
  refuseWorldWritable,
  slugify,
  validateIsoDate,
  validateJsonSafe,
  validateSlug,
  validateThreadState,
  validateThreadType,
  requireNonEmpty,
} from "./validate.ts";
import { Vault } from "./vault.ts";

const NOW = () => new Date().toISOString();

export class SqliteEngine implements Engine {
  private db!: Database;
  private cfg!: EngineConfig;
  private embedder: Embedder | null = null;
  private vault!: Vault;
  private connected = false;

  async connect(config: EngineConfig): Promise<void> {
    this.cfg = config;
    mkdirSync(dirname(config.dbPath), { recursive: true });
    await refuseWorldWritable(dirname(config.dbPath));
    this.db = new Database(config.dbPath, { create: true });
    this.db.exec("PRAGMA foreign_keys = ON;");
    this.db.exec("PRAGMA journal_mode = WAL;");
    this.db.exec("PRAGMA synchronous = NORMAL;");
    this.embedder = makeEmbedder(config.embedder);
    this.vault = new Vault(config.vaultDir, config.keysDir);
    this.connected = true;
  }

  async close(): Promise<void> {
    if (this.connected) {
      this.db.close();
      this.connected = false;
    }
  }

  async initSchema(): Promise<void> {
    const schemaPath = resolveSchemaPath();
    const sql = readFileSync(schemaPath, "utf8");
    this.db.exec(sql);
  }

  // ------------------------------------------------------------ threads
  async createThread(input: NewThread): Promise<Thread> {
    validateThreadType(input.type);
    requireNonEmpty(input.title, "title");
    const id = input.id ? validateSlug(input.id, "thread.id") : defaultThreadId(input);
    validateSlug(id, "thread.id");
    const now = NOW();
    const state = input.state ?? "open";
    validateThreadState(state);
    this.db
      .prepare(
        `INSERT INTO threads(id,type,subtype,title,state,current_state,priority,opened_at,updated_at,frontmatter_json)
         VALUES(?,?,?,?,?,?,?,?,?,?)`,
      )
      .run(
        id,
        input.type,
        input.subtype ?? null,
        input.title,
        state,
        input.currentState ?? null,
        input.priority ?? 0,
        now,
        now,
        validateJsonSafe(input.frontmatter, "frontmatter"),
      );
    this.upsertFts("thread", id, input.title, input.currentState ?? "");
    await this.maybeEmbed("thread", id, `${input.title}\n\n${input.currentState ?? ""}`);
    const t = await this.getThread(id);
    if (!t) throw new Error(`thread ${id} vanished after insert`);
    return t;
  }

  async getThread(id: string): Promise<Thread | null> {
    validateSlug(id, "thread.id");
    const r = this.db.prepare(`SELECT * FROM threads WHERE id=?`).get(id) as any;
    return r ? rowToThread(r) : null;
  }

  async updateThread(
    id: string,
    patch: Partial<NewThread> & { state?: Thread["state"] },
  ): Promise<Thread> {
    validateSlug(id, "thread.id");
    const existing = await this.getThread(id);
    if (!existing) throw new Error(`thread not found: ${id}`);
    const merged = {
      type: patch.type ?? existing.type,
      subtype: patch.subtype ?? existing.subtype ?? null,
      title: patch.title ?? existing.title,
      state: patch.state ?? existing.state,
      current_state: patch.currentState ?? existing.currentState ?? null,
      priority: patch.priority ?? existing.priority,
      frontmatter: patch.frontmatter ?? existing.frontmatter ?? null,
    };
    validateThreadType(merged.type);
    validateThreadState(merged.state);
    const now = NOW();
    this.db
      .prepare(
        `UPDATE threads SET type=?, subtype=?, title=?, state=?, current_state=?, priority=?, frontmatter_json=?, updated_at=? WHERE id=?`,
      )
      .run(
        merged.type,
        merged.subtype,
        merged.title,
        merged.state,
        merged.current_state,
        merged.priority,
        validateJsonSafe(merged.frontmatter, "frontmatter"),
        now,
        id,
      );
    this.upsertFts("thread", id, merged.title, merged.current_state ?? "");
    await this.maybeEmbed("thread", id, `${merged.title}\n\n${merged.current_state ?? ""}`);
    const t = await this.getThread(id);
    if (!t) throw new Error(`thread ${id} vanished after update`);
    return t;
  }

  async closeThread(id: string, note?: string): Promise<void> {
    validateSlug(id, "thread.id");
    const now = NOW();
    this.db
      .prepare(`UPDATE threads SET state='done', closed_at=?, updated_at=? WHERE id=?`)
      .run(now, now, id);
    if (note) {
      await this.appendLedger({
        threadId: id,
        kind: "milestone",
        summary: "thread closed",
        detail: note,
        source: "engine",
      });
    }
  }

  async listThreads(filter: ThreadFilter = {}): Promise<Thread[]> {
    const where: string[] = [];
    const args: any[] = [];
    if (filter.state) {
      const states = Array.isArray(filter.state) ? filter.state : [filter.state];
      where.push(`state IN (${states.map(() => "?").join(",")})`);
      args.push(...states);
    }
    if (filter.type) {
      validateThreadType(filter.type);
      where.push(`type = ?`);
      args.push(filter.type);
    }
    if (filter.subtype) {
      where.push(`subtype = ?`);
      args.push(filter.subtype);
    }
    if (filter.priorityMin != null) {
      where.push(`priority >= ?`);
      args.push(filter.priorityMin);
    }
    if (filter.updatedSince) {
      where.push(`updated_at >= ?`);
      args.push(validateIsoDate(filter.updatedSince, "updatedSince"));
    }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const limit = filter.limit && filter.limit > 0 ? Math.min(filter.limit, 500) : 200;
    const rows = this.db
      .prepare(
        `SELECT * FROM threads ${whereSql} ORDER BY
           CASE state WHEN 'open' THEN 0 WHEN 'blocked' THEN 1 WHEN 'done' THEN 2 ELSE 3 END,
           priority DESC, updated_at DESC LIMIT ?`,
      )
      .all(...args, limit) as any[];
    return rows.map(rowToThread);
  }

  // ------------------------------------------------------------ people
  async upsertPerson(p: NewPerson): Promise<Person> {
    requireNonEmpty(p.displayName, "displayName");
    const id = p.id ? validateSlug(p.id, "person.id") : slugify(p.displayName);
    validateSlug(id, "person.id");
    const existing = this.db.prepare(`SELECT * FROM people WHERE id=?`).get(id) as any;
    const merged = {
      display_name: p.displayName ?? existing?.display_name,
      relationship: p.relationship ?? existing?.relationship ?? null,
      role: p.role ?? existing?.role ?? null,
      tone_profile_json:
        validateJsonSafe(p.toneProfile, "toneProfile") ?? existing?.tone_profile_json ?? null,
      contact_channels_json:
        validateJsonSafe(p.contactChannels, "contactChannels") ?? existing?.contact_channels_json ?? null,
      notes: p.notes ?? existing?.notes ?? null,
      frontmatter_json:
        validateJsonSafe(p.frontmatter, "frontmatter") ?? existing?.frontmatter_json ?? null,
    };
    if (existing) {
      this.db
        .prepare(
          `UPDATE people SET display_name=?, relationship=?, role=?, tone_profile_json=?, contact_channels_json=?, notes=?, frontmatter_json=? WHERE id=?`,
        )
        .run(
          merged.display_name,
          merged.relationship,
          merged.role,
          merged.tone_profile_json,
          merged.contact_channels_json,
          merged.notes,
          merged.frontmatter_json,
          id,
        );
    } else {
      this.db
        .prepare(
          `INSERT INTO people(id,display_name,relationship,role,tone_profile_json,contact_channels_json,notes,frontmatter_json) VALUES(?,?,?,?,?,?,?,?)`,
        )
        .run(
          id,
          merged.display_name,
          merged.relationship,
          merged.role,
          merged.tone_profile_json,
          merged.contact_channels_json,
          merged.notes,
          merged.frontmatter_json,
        );
    }
    const body = [merged.role, merged.notes].filter(Boolean).join("\n");
    this.upsertFts("person", id, merged.display_name, body);
    await this.maybeEmbed("person", id, `${merged.display_name}\n${body}`);
    const r = await this.getPerson(id);
    if (!r) throw new Error(`person ${id} vanished after upsert`);
    return r;
  }

  async getPerson(id: string): Promise<Person | null> {
    validateSlug(id, "person.id");
    const r = this.db.prepare(`SELECT * FROM people WHERE id=?`).get(id) as any;
    return r ? rowToPerson(r) : null;
  }

  async listPeople(filter: PersonFilter = {}): Promise<Person[]> {
    const where: string[] = [];
    const args: any[] = [];
    if (filter.relationship) {
      where.push(`relationship = ?`);
      args.push(filter.relationship);
    }
    if (filter.q) {
      where.push(`(display_name LIKE ? OR role LIKE ?)`);
      args.push(`%${filter.q}%`, `%${filter.q}%`);
    }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const limit = filter.limit && filter.limit > 0 ? Math.min(filter.limit, 500) : 200;
    const rows = this.db
      .prepare(`SELECT * FROM people ${whereSql} ORDER BY display_name LIMIT ?`)
      .all(...args, limit) as any[];
    return rows.map(rowToPerson);
  }

  // ------------------------------------------------------------ commitments
  async addCommitment(c: NewCommitment): Promise<Commitment> {
    validateSlug(c.threadId, "threadId");
    requireNonEmpty(c.description, "description");
    if (c.direction !== "inbound" && c.direction !== "outbound") {
      throw new Error(`direction must be 'inbound' or 'outbound'`);
    }
    const id = c.id ? validateSlug(c.id, "commitment.id") : `c-${randomUUID().slice(0, 8)}`;
    const due = validateIsoDate(c.dueAt, "dueAt") ?? null;
    this.db
      .prepare(
        `INSERT INTO commitments(id,thread_id,direction,counterparty_id,description,due_at,status) VALUES(?,?,?,?,?,?,?)`,
      )
      .run(
        id,
        c.threadId,
        c.direction,
        c.counterpartyId ?? null,
        c.description,
        due,
        c.status ?? "pending",
      );
    // Touch parent thread so it surfaces in triage.
    this.db.prepare(`UPDATE threads SET updated_at=? WHERE id=?`).run(NOW(), c.threadId);
    const r = this.db.prepare(`SELECT * FROM commitments WHERE id=?`).get(id) as any;
    return rowToCommitment(r);
  }

  async resolveCommitment(id: string, note?: string): Promise<void> {
    validateSlug(id, "commitment.id");
    const now = NOW();
    this.db
      .prepare(`UPDATE commitments SET status='resolved', resolved_at=?, resolution_note=? WHERE id=?`)
      .run(now, note ?? null, id);
    const row = this.db.prepare(`SELECT thread_id, description FROM commitments WHERE id=?`).get(id) as any;
    if (row) {
      await this.appendLedger({
        threadId: row.thread_id,
        kind: "milestone",
        summary: `commitment resolved: ${row.description}`,
        detail: note,
        source: "engine",
      });
    }
  }

  async pendingCommitments(filter: CommitmentFilter = {}): Promise<Commitment[]> {
    const where: string[] = [];
    const args: any[] = [];
    if (filter.status) {
      where.push(`status = ?`);
      args.push(filter.status);
    } else {
      where.push(`status = 'pending'`);
    }
    if (filter.threadId) {
      where.push(`thread_id = ?`);
      args.push(filter.threadId);
    }
    if (filter.direction) {
      where.push(`direction = ?`);
      args.push(filter.direction);
    }
    if (filter.overdueOnly) {
      where.push(`due_at IS NOT NULL AND due_at < ?`);
      args.push(NOW());
    }
    if (filter.dueBefore) {
      where.push(`due_at IS NOT NULL AND due_at <= ?`);
      args.push(validateIsoDate(filter.dueBefore, "dueBefore"));
    }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const limit = filter.limit && filter.limit > 0 ? Math.min(filter.limit, 500) : 200;
    const rows = this.db
      .prepare(
        `SELECT * FROM commitments ${whereSql} ORDER BY (due_at IS NULL), due_at ASC, created_at ASC LIMIT ?`,
      )
      .all(...args, limit) as any[];
    return rows.map(rowToCommitment);
  }

  // ------------------------------------------------------------ ledger
  async appendLedger(e: NewLedgerEntry): Promise<LedgerEntry> {
    validateSlug(e.threadId, "threadId");
    requireNonEmpty(e.summary, "summary");
    const at = validateIsoDate(e.at, "at") ?? NOW();
    const peopleIds = e.peopleIds ? validateJsonSafe(e.peopleIds, "peopleIds") : null;
    const meta = e.metadata ? validateJsonSafe(e.metadata, "metadata") : null;
    const info = this.db
      .prepare(
        `INSERT INTO ledger_entries(thread_id,at,kind,summary,detail,source,people_ids_json,artifact_id,metadata_json)
         VALUES(?,?,?,?,?,?,?,?,?)`,
      )
      .run(
        e.threadId,
        at,
        e.kind,
        e.summary,
        e.detail ?? null,
        e.source ?? null,
        peopleIds,
        e.artifactId ?? null,
        meta,
      );
    this.db.prepare(`UPDATE threads SET updated_at=? WHERE id=?`).run(NOW(), e.threadId);
    const id = Number(info.lastInsertRowid);
    this.upsertFts("ledger", String(id), e.summary, e.detail ?? "");
    await this.maybeEmbed("ledger", String(id), `${e.summary}\n${e.detail ?? ""}`);
    const row = this.db.prepare(`SELECT * FROM ledger_entries WHERE id=?`).get(id) as any;
    return rowToLedger(row);
  }

  async getLedger(threadId: string, limit = 100): Promise<LedgerEntry[]> {
    validateSlug(threadId, "threadId");
    const rows = this.db
      .prepare(`SELECT * FROM ledger_entries WHERE thread_id=? ORDER BY at DESC, id DESC LIMIT ?`)
      .all(threadId, Math.min(limit, 1000)) as any[];
    return rows.map(rowToLedger);
  }

  // ------------------------------------------------------------ artifacts
  async saveArtifact(a: NewArtifact): Promise<Artifact> {
    requireNonEmpty(a.title, "title");
    requireNonEmpty(a.body, "body");
    const id = a.id ? validateSlug(a.id, "artifact.id") : `a-${randomUUID().slice(0, 8)}`;
    let version = 1;
    if (a.parentArtifactId) {
      const parent = this.db
        .prepare(`SELECT version FROM artifacts WHERE id=?`)
        .get(a.parentArtifactId) as any;
      if (parent) version = (parent.version as number) + 1;
    }
    this.db
      .prepare(
        `INSERT INTO artifacts(id,thread_id,kind,title,body,created_by,version,parent_artifact_id) VALUES(?,?,?,?,?,?,?,?)`,
      )
      .run(
        id,
        a.threadId ?? null,
        a.kind,
        a.title,
        a.body,
        a.createdBy ?? null,
        version,
        a.parentArtifactId ?? null,
      );
    this.upsertFts("artifact", id, a.title, a.body);
    await this.maybeEmbed("artifact", id, `${a.title}\n\n${a.body}`);
    if (a.threadId) {
      this.db.prepare(`UPDATE threads SET updated_at=? WHERE id=?`).run(NOW(), a.threadId);
    }
    const r = await this.getArtifact(id);
    if (!r) throw new Error(`artifact ${id} vanished after insert`);
    return r;
  }

  async getArtifact(id: string): Promise<Artifact | null> {
    validateSlug(id, "artifact.id");
    const r = this.db.prepare(`SELECT * FROM artifacts WHERE id=?`).get(id) as any;
    return r ? rowToArtifact(r) : null;
  }

  async listArtifacts(threadId?: string): Promise<Artifact[]> {
    const rows = threadId
      ? (this.db
          .prepare(`SELECT * FROM artifacts WHERE thread_id=? ORDER BY created_at DESC LIMIT 500`)
          .all(threadId) as any[])
      : (this.db
          .prepare(`SELECT * FROM artifacts ORDER BY created_at DESC LIMIT 500`)
          .all() as any[]);
    return rows.map(rowToArtifact);
  }

  // ------------------------------------------------------------ vault
  async vaultWrite(item: NewVaultItem, bytes: Uint8Array): Promise<VaultItem> {
    const id = item.id ? validateSlug(item.id, "vault.id") : `v-${randomUUID().slice(0, 8)}`;
    const { encryptedPath, sha256, bytes: n } = this.vault.write(id, bytes);
    this.db
      .prepare(
        `INSERT INTO vault_items(id,thread_id,original_filename,mime_type,sha256,bytes,encrypted_path,notes) VALUES(?,?,?,?,?,?,?,?)`,
      )
      .run(
        id,
        item.threadId ?? null,
        item.originalFilename,
        item.mimeType ?? null,
        sha256,
        n,
        encryptedPath,
        item.notes ?? null,
      );
    const r = this.db.prepare(`SELECT * FROM vault_items WHERE id=?`).get(id) as any;
    return rowToVault(r);
  }

  async vaultRead(id: string): Promise<Uint8Array> {
    validateSlug(id, "vault.id");
    const r = this.db.prepare(`SELECT encrypted_path FROM vault_items WHERE id=?`).get(id) as any;
    if (!r) throw new Error(`vault item not found: ${id}`);
    return this.vault.read(r.encrypted_path);
  }

  async vaultList(threadId?: string): Promise<VaultItem[]> {
    const rows = threadId
      ? (this.db
          .prepare(`SELECT * FROM vault_items WHERE thread_id=? ORDER BY created_at DESC`)
          .all(threadId) as any[])
      : (this.db
          .prepare(`SELECT * FROM vault_items ORDER BY created_at DESC LIMIT 500`)
          .all() as any[]);
    return rows.map(rowToVault);
  }

  // ------------------------------------------------------------ search
  async searchKeyword(q: string, opts?: SearchOpts): Promise<SearchHit[]> {
    return keywordSearch(this.db, q, opts);
  }
  async searchVector(q: string, opts?: SearchOpts): Promise<SearchHit[]> {
    if (!this.embedder) return [];
    return vectorSearch(this.db, this.embedder, q, opts);
  }
  async searchHybrid(q: string, opts?: SearchOpts): Promise<SearchHit[]> {
    return hybridSearch(this.db, this.embedder, q, opts);
  }

  // ------------------------------------------------------------ signals
  async pushSignal(s: NewSignal): Promise<Signal> {
    const payload = validateJsonSafe(s.payload, "payload");
    const info = this.db
      .prepare(`INSERT INTO signals(kind,payload_json) VALUES(?,?)`)
      .run(s.kind, payload);
    const id = Number(info.lastInsertRowid);
    const r = this.db.prepare(`SELECT * FROM signals WHERE id=?`).get(id) as any;
    return rowToSignal(r);
  }

  async pullSignals(kinds?: string[], since?: Date): Promise<Signal[]> {
    const where: string[] = ["consumed = 0"];
    const args: any[] = [];
    if (kinds && kinds.length) {
      where.push(`kind IN (${kinds.map(() => "?").join(",")})`);
      args.push(...kinds);
    }
    if (since) {
      where.push(`at >= ?`);
      args.push(since.toISOString());
    }
    const rows = this.db
      .prepare(`SELECT * FROM signals WHERE ${where.join(" AND ")} ORDER BY at ASC LIMIT 100`)
      .all(...args) as any[];
    if (rows.length > 0) {
      const ids = rows.map((r) => r.id);
      this.db
        .prepare(`UPDATE signals SET consumed=1 WHERE id IN (${ids.map(() => "?").join(",")})`)
        .run(...ids);
    }
    return rows.map(rowToSignal);
  }

  // ------------------------------------------------------------ admin
  async stats(): Promise<Stats> {
    const num = (q: string, ...a: any[]) =>
      (this.db.prepare(q).get(...a) as any)?.n as number;
    const threadsTotal = num(`SELECT COUNT(*) AS n FROM threads`);
    const threadsOpen = num(`SELECT COUNT(*) AS n FROM threads WHERE state='open'`);
    const threadsDone = num(`SELECT COUNT(*) AS n FROM threads WHERE state='done'`);
    const threadsArch = num(`SELECT COUNT(*) AS n FROM threads WHERE state='archived'`);
    const cPending = num(`SELECT COUNT(*) AS n FROM commitments WHERE status='pending'`);
    const cOverdue = num(
      `SELECT COUNT(*) AS n FROM commitments WHERE status='pending' AND due_at IS NOT NULL AND due_at < ?`,
      NOW(),
    );
    const cResolved = num(`SELECT COUNT(*) AS n FROM commitments WHERE status='resolved'`);
    const people = num(`SELECT COUNT(*) AS n FROM people`);
    const artifacts = num(`SELECT COUNT(*) AS n FROM artifacts`);
    const vaultItems = num(`SELECT COUNT(*) AS n FROM vault_items`);
    const ledgerEntries = num(`SELECT COUNT(*) AS n FROM ledger_entries`);
    let dbSize = 0;
    try {
      dbSize = statSync(this.cfg.dbPath).size;
    } catch {
      // ignore
    }
    return {
      threads: { total: threadsTotal, open: threadsOpen, done: threadsDone, archived: threadsArch },
      commitments: { pending: cPending, overdue: cOverdue, resolved: cResolved },
      people,
      artifacts,
      vaultItems,
      ledgerEntries,
      dbSizeBytes: dbSize,
    };
  }

  async health(): Promise<Health> {
    const issues: string[] = [];
    let ftsOk = false;
    try {
      this.db.prepare(`SELECT count(*) FROM fts`).get();
      ftsOk = true;
    } catch (e: any) {
      issues.push(`fts unavailable: ${e?.message ?? e}`);
    }
    const vectorEnabled = this.embedder !== null;
    if (!vectorEnabled) issues.push("embedder not configured — keyword-only search");
    const schemaRow = this.db.prepare(`SELECT value FROM meta WHERE key='schema_version'`).get() as any;
    const vaultWritable = this.vault.isWritable();
    if (!vaultWritable) issues.push("vault directory not writable");
    return {
      ok: ftsOk && vaultWritable,
      schemaVersion: schemaRow?.value ?? "unknown",
      ftsEnabled: ftsOk,
      vectorEnabled,
      vaultWritable,
      issues,
    };
  }

  // ------------------------------------------------------------ internals
  private upsertFts(sourceType: string, sourceId: string, title: string, body: string) {
    this.db
      .prepare(`DELETE FROM fts WHERE source_type=? AND source_id=?`)
      .run(sourceType, sourceId);
    this.db
      .prepare(`INSERT INTO fts(source_type, source_id, title, body) VALUES(?,?,?,?)`)
      .run(sourceType, sourceId, title ?? "", body ?? "");
  }

  private async maybeEmbed(sourceType: string, sourceId: string, text: string) {
    if (!this.embedder) return;
    const chunks = chunkText(text, 1200);
    if (chunks.length === 0) return;
    let vectors: Float32Array[];
    try {
      vectors = await this.embedder.embed(chunks);
    } catch (e: any) {
      // Degrade gracefully. We still have keyword search.
      console.error(`[cairn] embedder failed: ${e?.message ?? e} — falling back to keyword-only`);
      return;
    }
    this.db
      .prepare(`DELETE FROM chunks WHERE source_type=? AND source_id=?`)
      .run(sourceType, sourceId);
    const stmt = this.db.prepare(
      `INSERT INTO chunks(source_type,source_id,chunk_index,chunk_text,embedding,dim) VALUES(?,?,?,?,?,?)`,
    );
    for (let i = 0; i < chunks.length; i++) {
      stmt.run(sourceType, sourceId, i, chunks[i]!, embeddingToBlob(vectors[i]!), this.embedder.dim);
    }
  }
}

// ---------------------------------------------------------------- helpers

function resolveSchemaPath(): string {
  // Works whether running from src/ or from a bun-compiled binary.
  const here = typeof __filename !== "undefined" ? __filename : fileURLToPath(import.meta.url);
  return join(dirname(here), "schema.sql");
}

function defaultThreadId(t: NewThread): string {
  const date = new Date().toISOString().slice(0, 10);
  const base = slugify(t.title);
  return `${t.type}.${t.subtype ? `${t.subtype}.` : ""}${base}-${date}`;
}

function chunkText(s: string, maxLen: number): string[] {
  const trimmed = s.trim();
  if (trimmed.length === 0) return [];
  if (trimmed.length <= maxLen) return [trimmed];
  const out: string[] = [];
  for (let i = 0; i < trimmed.length; i += maxLen) {
    out.push(trimmed.slice(i, i + maxLen));
  }
  return out;
}

function rowToThread(r: any): Thread {
  return {
    id: r.id,
    type: r.type,
    subtype: r.subtype ?? null,
    title: r.title,
    state: r.state,
    currentState: r.current_state ?? null,
    priority: r.priority ?? 0,
    openedAt: r.opened_at,
    closedAt: r.closed_at ?? null,
    updatedAt: r.updated_at,
    frontmatter: jsonOrNull(r.frontmatter_json),
  };
}
function rowToPerson(r: any): Person {
  return {
    id: r.id,
    displayName: r.display_name,
    relationship: r.relationship ?? null,
    role: r.role ?? null,
    toneProfile: jsonOrNull(r.tone_profile_json),
    contactChannels: jsonOrNull(r.contact_channels_json),
    lastInteractionAt: r.last_interaction_at ?? null,
    notes: r.notes ?? null,
    frontmatter: jsonOrNull(r.frontmatter_json),
  };
}
function rowToCommitment(r: any): Commitment {
  return {
    id: r.id,
    threadId: r.thread_id,
    direction: r.direction,
    counterpartyId: r.counterparty_id ?? null,
    description: r.description,
    dueAt: r.due_at ?? null,
    status: r.status,
    createdAt: r.created_at,
    resolvedAt: r.resolved_at ?? null,
    resolutionNote: r.resolution_note ?? null,
  };
}
function rowToLedger(r: any): LedgerEntry {
  return {
    id: r.id,
    threadId: r.thread_id,
    at: r.at,
    kind: r.kind,
    summary: r.summary,
    detail: r.detail ?? null,
    source: r.source ?? null,
    peopleIds: jsonOrNull(r.people_ids_json) ?? [],
    artifactId: r.artifact_id ?? null,
    metadata: jsonOrNull(r.metadata_json),
  };
}
function rowToArtifact(r: any): Artifact {
  return {
    id: r.id,
    threadId: r.thread_id ?? null,
    kind: r.kind,
    title: r.title,
    body: r.body,
    createdAt: r.created_at,
    createdBy: r.created_by ?? null,
    sentAt: r.sent_at ?? null,
    version: r.version ?? 1,
    parentArtifactId: r.parent_artifact_id ?? null,
  };
}
function rowToVault(r: any): VaultItem {
  return {
    id: r.id,
    threadId: r.thread_id ?? null,
    originalFilename: r.original_filename,
    mimeType: r.mime_type ?? null,
    sha256: r.sha256,
    bytes: r.bytes,
    encryptedPath: r.encrypted_path,
    createdAt: r.created_at,
    notes: r.notes ?? null,
  };
}
function rowToSignal(r: any): Signal {
  return {
    id: r.id,
    at: r.at,
    kind: r.kind,
    payload: jsonOrNull(r.payload_json),
    consumed: !!r.consumed,
  };
}
function jsonOrNull(v: unknown): any {
  if (v === null || v === undefined) return null;
  if (typeof v !== "string") return v;
  try {
    return JSON.parse(v);
  } catch {
    return null;
  }
}
