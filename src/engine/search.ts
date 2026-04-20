// Hybrid search: FTS5 (keyword) + in-memory cosine over stored embeddings (vector)
// fused with Reciprocal Rank Fusion. We do not depend on sqlite-vec in v0.1.0
// so install works everywhere bun:sqlite does; when a user has a lot of chunks,
// swapping in a vec0 virtual table is a future optimization documented in DECISIONS.

import type { Database } from "bun:sqlite";
import { type Embedder, blobToEmbedding, cosineSim } from "./embed.ts";
import type { SearchHit, SearchOpts } from "./types.ts";

const RRF_K = 60;

export async function keywordSearch(
  db: Database,
  q: string,
  opts: SearchOpts = {},
): Promise<SearchHit[]> {
  const limit = opts.limit ?? 20;
  const ftsQuery = toFtsQuery(q);
  if (!ftsQuery) return [];
  const args: any[] = [ftsQuery];
  let typeFilter = "";
  if (opts.sourceTypes && opts.sourceTypes.length) {
    typeFilter = ` AND fts.source_type IN (${opts.sourceTypes.map(() => "?").join(",")})`;
    args.push(...opts.sourceTypes);
  }
  const rows = db
    .prepare(
      `SELECT fts.source_type, fts.source_id, fts.title, snippet(fts, 3, '[', ']', '…', 12) AS snip,
              bm25(fts) AS score
       FROM fts
       WHERE fts MATCH ?${typeFilter}
       ORDER BY score ASC LIMIT ?`,
    )
    .all(...args, limit) as any[];
  return rows.map((r) => ({
    sourceType: r.source_type,
    sourceId: r.source_id,
    title: r.title ?? "",
    snippet: r.snip ?? "",
    // bm25() returns a negative-ish number where lower is better; invert for a
    // stable "higher is better" score used only for display. Fusion uses rank.
    score: -Number(r.score ?? 0),
    breakdown: { keyword: -Number(r.score ?? 0) },
  }));
}

export async function vectorSearch(
  db: Database,
  embedder: Embedder,
  q: string,
  opts: SearchOpts = {},
): Promise<SearchHit[]> {
  const limit = opts.limit ?? 20;
  const [qvec] = await embedder.embed([q]);
  if (!qvec) return [];
  let where = "dim = ?";
  const args: any[] = [embedder.dim];
  if (opts.sourceTypes && opts.sourceTypes.length) {
    where += ` AND source_type IN (${opts.sourceTypes.map(() => "?").join(",")})`;
    args.push(...opts.sourceTypes);
  }
  const rows = db
    .prepare(`SELECT source_type, source_id, chunk_text, embedding FROM chunks WHERE ${where}`)
    .all(...args) as any[];
  // Score each chunk; keep best per (source_type, source_id).
  const best = new Map<string, { hit: SearchHit; score: number }>();
  for (const r of rows) {
    const e = blobToEmbedding(r.embedding);
    if (!e) continue;
    const sim = cosineSim(qvec, e);
    const key = `${r.source_type}:${r.source_id}`;
    const prev = best.get(key);
    if (!prev || sim > prev.score) {
      best.set(key, {
        score: sim,
        hit: {
          sourceType: r.source_type,
          sourceId: r.source_id,
          title: "",
          snippet: String(r.chunk_text ?? "").slice(0, 200),
          score: sim,
          breakdown: { vector: sim },
        },
      });
    }
  }
  const sorted = [...best.values()].sort((a, b) => b.score - a.score).slice(0, limit);
  // Fill in titles from whichever table the hit came from.
  for (const { hit } of sorted) {
    hit.title = titleFor(db, hit.sourceType, hit.sourceId);
  }
  return sorted.map((s) => s.hit);
}

export async function hybridSearch(
  db: Database,
  embedder: Embedder | null,
  q: string,
  opts: SearchOpts = {},
): Promise<SearchHit[]> {
  const limit = opts.limit ?? 20;
  const kw = await keywordSearch(db, q, { ...opts, limit: limit * 2 });
  const vec = embedder ? await vectorSearch(db, embedder, q, { ...opts, limit: limit * 2 }) : [];
  // RRF fusion.
  const fused = new Map<string, SearchHit & { fusion: number }>();
  const bump = (list: SearchHit[], tag: "keyword" | "vector") => {
    list.forEach((hit, i) => {
      const key = `${hit.sourceType}:${hit.sourceId}`;
      const contribution = 1 / (RRF_K + i + 1);
      const existing = fused.get(key);
      if (existing) {
        existing.fusion += contribution;
        existing.breakdown = {
          ...(existing.breakdown ?? {}),
          [tag]: hit.breakdown?.[tag] ?? hit.score,
        };
        if (!existing.snippet && hit.snippet) existing.snippet = hit.snippet;
      } else {
        fused.set(key, {
          ...hit,
          fusion: contribution,
          breakdown: { [tag]: hit.breakdown?.[tag] ?? hit.score },
        });
      }
    });
  };
  bump(kw, "keyword");
  bump(vec, "vector");
  const ranked = [...fused.values()]
    .sort((a, b) => b.fusion - a.fusion)
    .slice(0, limit)
    .map(({ fusion, ...rest }) => ({ ...rest, score: fusion }));
  return ranked;
}

function toFtsQuery(q: string): string {
  // Guard against FTS5 special chars in user input. Quote each bareword,
  // join with AND for recall-friendly behavior. We do not interpolate unquoted.
  const terms = q
    .trim()
    .split(/\s+/)
    .filter((t) => t.length > 0)
    .map((t) => t.replace(/"/g, ""))
    .map((t) => `"${t}"*`);
  return terms.join(" AND ");
}

function titleFor(db: Database, sourceType: string, sourceId: string): string {
  try {
    if (sourceType === "thread") {
      return (
        (db.prepare(`SELECT title FROM threads WHERE id=?`).get(sourceId) as any)?.title ?? ""
      );
    }
    if (sourceType === "person") {
      return (
        (db.prepare(`SELECT display_name AS title FROM people WHERE id=?`).get(sourceId) as any)
          ?.title ?? ""
      );
    }
    if (sourceType === "artifact") {
      return (
        (db.prepare(`SELECT title FROM artifacts WHERE id=?`).get(sourceId) as any)?.title ?? ""
      );
    }
    if (sourceType === "ledger") {
      return (
        (db.prepare(`SELECT summary AS title FROM ledger_entries WHERE id=?`).get(sourceId) as any)
          ?.title ?? ""
      );
    }
  } catch {
    // fall through
  }
  return "";
}
