import { c, humanDate, parseFlags, withEngine } from "../ctx.ts";

// `prep` is kept CLI-only as a structured, deterministic brief. The `prep` skill
// (skills/prep/SKILL.md) layers LLM synthesis on top when an agent invokes it.

export async function cmdPrep(args: string[]) {
  const { positional, flags } = parseFlags(args);
  const target = positional.join(" ");
  if (!target) throw new Error(`cairn prep <thread-id or person-id or "meeting title">`);
  await withEngine(async (engine) => {
    // Try thread first, then person, then a text search.
    const thread = await engine.getThread(target).catch(() => null);
    const person = !thread ? await engine.getPerson(target).catch(() => null) : null;

    if (thread) {
      console.log(c.head(`Prep — ${thread.title}`));
      console.log(c.dim(`  ${thread.id} · ${thread.type}${thread.subtype ? "/" + thread.subtype : ""} · ${thread.state}`));
      console.log("");
      if (thread.currentState) {
        console.log(c.head("What's actually going on"));
        console.log(`  ${thread.currentState.split("\n").slice(0, 6).join("\n  ")}`);
        console.log("");
      }
      const ledger = await engine.getLedger(thread.id, 6);
      if (ledger.length) {
        console.log(c.head("Where we left off"));
        for (const l of ledger) console.log(`  ${c.dim(humanDate(l.at))}  ${l.summary}`);
        console.log("");
      }
      const pending = await engine.pendingCommitments({ threadId: thread.id });
      if (pending.length) {
        console.log(c.head("Open threads that may surface"));
        for (const p of pending) {
          const arrow = p.direction === "outbound" ? "→" : "←";
          console.log(`  ${arrow} ${p.description} ${c.dim(`(due ${humanDate(p.dueAt)})`)}`);
        }
        console.log("");
      }
      const artifacts = await engine.listArtifacts(thread.id);
      const latestDraft = artifacts.find((a) => !a.sentAt);
      if (latestDraft) {
        console.log(c.head("Three things you might say"));
        console.log(`  · see draft: ${c.accent(latestDraft.id)} — "${latestDraft.title}"`);
      }
      return;
    }

    if (person) {
      console.log(c.head(`Prep — ${person.displayName}`));
      if (person.role) console.log(c.dim(`  ${person.role}`));
      console.log("");
      const kw = await engine.searchHybrid(person.displayName, { limit: 6 });
      if (kw.length) {
        console.log(c.head("Recent context"));
        for (const h of kw) {
          console.log(`  ${c.accent(h.sourceType)} ${h.title || h.sourceId}`);
          if (h.snippet) console.log(`    ${c.dim(h.snippet.slice(0, 180))}`);
        }
      }
      return;
    }

    // Fall back: hybrid search over the raw query.
    const hits = await engine.searchHybrid(target, { limit: 8 });
    if (hits.length === 0) {
      console.log(c.dim(`I don't have prep material for "${target}".`));
      return;
    }
    console.log(c.head(`Prep — ${target}`));
    console.log("");
    for (const h of hits) {
      console.log(`  ${c.accent(h.sourceType)}  ${c.head(h.title || h.sourceId)}`);
      if (h.snippet) console.log(`    ${c.dim(h.snippet.slice(0, 180))}`);
    }
  });
  if (flags.json) {
    // Placeholder reserved for future structured output consumers.
  }
}
