# Decisions

Append-only log of meaningful tradeoffs made while building Cairn. Each entry is dated. We rewrite only to fix factual errors, not to revise positions.

## 2026-04-21 — Language and runtime: TypeScript + Bun

Chose TypeScript + Bun over Rust or Go. Reasons: (a) the MCP TypeScript SDK (`@modelcontextprotocol/sdk`) is the most mature implementation; (b) `bun build --compile` gives single-binary distribution for Linux/macOS; (c) the agent-runtime ecosystem (OpenClaw, Hermes, Claude Code) is predominantly TS; (d) library-mode embedding in other TS projects is the most likely non-CLI use case.

## 2026-04-21 — Default storage: SQLite with WAL

SQLite is the only local-first DB with FTS5, durable write semantics, zero ops, and universal availability. Using `bun:sqlite` (not `better-sqlite3`) to keep the dependency graph native to Bun and avoid a node-gyp build. Trade: loses Windows support for the compiled binary for now (future release workflow can add `bun-windows-x64-baseline`).

## 2026-04-21 — Vector search: in-memory cosine over BLOB-stored embeddings, not sqlite-vec

v0.1.0 does not depend on `sqlite-vec`. We store embeddings as `BLOB` in a chunks table and do a full scan + cosine in TypeScript. Reason: `sqlite-vec` requires loadable extensions, which Bun's sqlite supports but introduces platform-specific packaging we don't want to ship in v0.1.0. Full-scan is fine for personal data volumes (<100k chunks) on modern hardware. Documented as a future optimization.

## 2026-04-21 — Hybrid fusion: RRF (k=60), not learned reranking

Reciprocal Rank Fusion at k=60 is the well-known default (Cormack et al.). It has no training data requirement, is robust to score-scale differences between BM25 and cosine, and is reproducible. A learned cross-encoder reranker would be better at some queries and worse at others; we skip it.

## 2026-04-21 — Embedder default: OpenAI text-embedding-3-small

Cheap (1536-dim, ~$0.02/M tokens), strong on retrieval benchmarks, broadly available. Users with no API key get keyword-only search and are told so explicitly. Anthropic does not offer a first-party embeddings API as of 2026-04; we do not bolt one on from a third party silently. Roadmap: provider-neutral via Vercel/Cloudflare AI Gateway.

## 2026-04-21 — Vault encryption: AES-256-GCM, file-per-item

One encrypted file per vault item, key at `~/.cairn/keys/vault.key` mode 0600. Rejected: (a) single-file vault archive (concurrency issues during writes), (b) storing ciphertext inline in SQLite BLOB columns (makes large-file handling awkward, complicates backup granularity). SQLCipher for whole-DB encryption is opt-in behind `cairn init --encrypted-db` because most users' real threat model is disk theft, addressed by OS-level FileVault/LUKS.

## 2026-04-21 — MCP transport: stdio only by default

The OX Security disclosures in April 2026 make clear that STDIO MCP has a permissive threat model. We don't try to fix that at the transport layer — we document it. HTTP transport is not offered in v0.1.0. If users want it, they can run `cairn serve --http host:port` (not wired in v0.1.0; roadmap) and accept the broader attack surface.

## 2026-04-21 — Ledger is append-only, enforced in code not triggers

We decided against SQLite triggers preventing UPDATE/DELETE on `ledger_entries`. Reason: migrations will sometimes legitimately need to touch the table (e.g., adding a column default). We document the invariant and enforce it in the Engine API. Tests verify the invariant from the API side.

## 2026-04-21 — Nine skills, not many

Verb-as-skill, noun-as-engine (see `docs/skills-are-verbs.md`). Shipping more skills at v0.1.0 would dilute the idea. The verbs cover the actual user loop; additions should be rare and justified.

## 2026-04-21 — CLI arg parser: hand-rolled, not commander/citty

Citty is a listed dep in `package.json` for future use, but v0.1.0 uses a tiny hand-rolled arg parser in `src/cli/ctx.ts`. Reasons: (a) the flag surface is small; (b) we want CLI output to match the brand voice, which is easier without library decorations. Can swap later without changing behavior.

## 2026-04-21 — Drift test enforces MCP/CLI symmetry

`test/drift.test.ts` verifies every MCP tool has a CLI path or is explicitly marked skill-only. The `__skill_only__` allowlist covers `ledger.append`, `vault.*`, and `signal.*` because they are only meaningfully invoked by agents running skills, not by humans at a terminal. If you add a CLI command for any of them, remove it from the allowlist.

## 2026-04-21 — No telemetry. Ever.

Not documented as a feature; documented as a hard commitment. Adding telemetry — even anonymous, even opt-in — would require a major-version break. This is intentional.

## 2026-04-21 — Stubs documented honestly

- `compat/managed-agents/install.ts` — delegates to a shared registration function that prints a STATUS.md reference; no-ops until Managed Agents MCP API stabilizes.
- `sync` CLI — the CLI entry prints orchestration instructions; the real work lives in the `sync` skill.
- `migrate --from things|ticktick|apple-notes` — exits with instructions to first export to markdown, then `cairn import`.

These are labeled as stubs where they appear. No misleading "works but not well."

## 2026-04-21 — Priorities at v0.1.0

In the 120-minute scaffolding session, we prioritized: (1) engine schema + SqliteEngine correctness, (2) MCP server wiring, (3) the `triage`, `prep`, `draft` skills. Everything else is present and functional; those three should be rock-solid.
