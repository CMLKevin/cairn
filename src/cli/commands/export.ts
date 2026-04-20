import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { c, parseFlags, withEngine } from "../ctx.ts";

// Export the entire database to a markdown mirror. One file per thread.
export async function cmdExport(args: string[]) {
  const { flags } = parseFlags(args);
  const dir = (flags.dir as string | undefined) ?? "./cairn-export";
  mkdirSync(dir, { recursive: true });
  await withEngine(async (engine) => {
    const threads = await engine.listThreads({ limit: 1000 });
    for (const t of threads) {
      const ledger = await engine.getLedger(t.id, 1000);
      const pending = await engine.pendingCommitments({ threadId: t.id });
      const artifacts = await engine.listArtifacts(t.id);
      const fm = [
        `---`,
        `id: ${t.id}`,
        `type: ${t.type}`,
        t.subtype ? `subtype: ${t.subtype}` : "",
        `state: ${t.state}`,
        `priority: ${t.priority}`,
        `opened_at: ${t.openedAt}`,
        `updated_at: ${t.updatedAt}`,
        `title: ${JSON.stringify(t.title)}`,
        `---`,
        "",
      ].filter(Boolean);
      const parts = [
        fm.join("\n"),
        `# ${t.title}`,
        "",
        t.currentState ?? "",
        "",
        pending.length ? "## Open commitments\n" : "",
        ...pending.map((p) => `- ${p.direction === "outbound" ? "→" : "←"} ${p.description} (due ${p.dueAt ?? "—"})`),
        "",
        ledger.length ? "## Ledger\n" : "",
        ...ledger.map((l) => `- ${l.at.slice(0, 10)} [${l.kind}] ${l.summary}${l.detail ? `\n  ${l.detail.split("\n").join("\n  ")}` : ""}`),
        "",
        artifacts.length ? "## Artifacts\n" : "",
        ...artifacts.map((a) => `### ${a.title} (${a.kind} v${a.version})\n\n${a.body}`),
      ];
      writeFileSync(join(dir, `${t.id}.md`), parts.join("\n"));
    }
    console.log(`${c.ok("exported")} ${threads.length} threads to ${dir}/`);
  });
}
