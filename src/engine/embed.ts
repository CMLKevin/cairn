// Pluggable embedder. Default: OpenAI text-embedding-3-small (1536).
// Fallback: no embeddings — keyword search continues to work.
// We chose small-and-cheap for the default because (a) the marginal quality
// of larger embeddings is not worth the cost for personal operational memory
// with a thousand threads, and (b) keeping $ low keeps the tool adoptable.

import type { EngineConfig } from "./types.ts";

export interface Embedder {
  readonly dim: number;
  readonly provider: string;
  embed(texts: string[]): Promise<Float32Array[]>;
}

export function makeEmbedder(cfg: EngineConfig["embedder"]): Embedder | null {
  if (!cfg || cfg.provider === "none" || !cfg.apiKey) return null;
  if (cfg.provider === "openai") {
    return new OpenAIEmbedder(cfg.apiKey, cfg.model ?? "text-embedding-3-small", cfg.dim ?? 1536);
  }
  if (cfg.provider === "anthropic") {
    // Anthropic does not ship a first-party embeddings API as of 2026-04.
    // Users with Anthropic keys should use the gateway or fall through to OpenAI.
    // For now we degrade gracefully to "no embedder."
    return null;
  }
  return null;
}

class OpenAIEmbedder implements Embedder {
  readonly provider = "openai";
  constructor(
    private apiKey: string,
    private model: string,
    public dim: number,
  ) {}

  async embed(texts: string[]): Promise<Float32Array[]> {
    if (texts.length === 0) return [];
    const res = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model: this.model, input: texts }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`embedder failed: ${res.status} ${res.statusText} — ${body.slice(0, 200)}`);
    }
    const json = (await res.json()) as { data: Array<{ embedding: number[] }> };
    return json.data.map((d) => Float32Array.from(d.embedding));
  }
}

// Serialize a Float32Array into a Buffer suitable for BLOB storage.
export function embeddingToBlob(e: Float32Array): Buffer {
  return Buffer.from(e.buffer, e.byteOffset, e.byteLength);
}

export function blobToEmbedding(b: Buffer | Uint8Array | null): Float32Array | null {
  if (!b || b.byteLength === 0) return null;
  const buf = Buffer.isBuffer(b) ? b : Buffer.from(b);
  // Copy into a new ArrayBuffer to guarantee alignment.
  const copy = new ArrayBuffer(buf.byteLength);
  new Uint8Array(copy).set(buf);
  return new Float32Array(copy);
}

export function cosineSim(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    dot += x * y;
    na += x * x;
    nb += y * y;
  }
  if (na === 0 || nb === 0) return 0;
  return dot / Math.sqrt(na * nb);
}
