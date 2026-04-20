import { c, parseFlags, withEngine } from "../ctx.ts";

export async function cmdRecall(args: string[]) {
  const { positional, flags } = parseFlags(args);
  const q = positional.join(" ");
  if (!q) throw new Error(`cairn recall "<query>"`);
  const mode = (flags.mode as string | undefined) ?? "hybrid";
  const limit = flags.limit ? Number(flags.limit) : 10;
  await withEngine(async (engine) => {
    let hits =
      mode === "keyword"
        ? await engine.searchKeyword(q, { limit })
        : mode === "vector"
          ? await engine.searchVector(q, { limit })
          : await engine.searchHybrid(q, { limit });
    if (flags.thread) {
      hits = hits.filter(
        (h) => h.sourceType !== "thread" || h.sourceId === (flags.thread as string),
      );
    }
    if (hits.length === 0) {
      console.log(c.dim("I don't have that."));
      return;
    }
    for (const h of hits) {
      console.log(`  ${c.accent(h.sourceType)}  ${c.head(h.title || h.sourceId)}`);
      console.log(`    ${c.dim(`id=${h.sourceId}`)}`);
      if (h.snippet) console.log(`    ${h.snippet.trim()}`);
    }
  });
}
