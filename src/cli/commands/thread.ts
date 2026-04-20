import { c, humanDate, parseFlags, printJson, withEngine } from "../ctx.ts";
import type { ThreadState, ThreadType } from "../../engine/types.ts";

export async function cmdThread(args: string[]) {
  const sub = args[0];
  const rest = args.slice(1);
  switch (sub) {
    case "create":
      return create(rest);
    case "list":
      return list(rest);
    case "show":
      return show(rest);
    case "close":
      return close(rest);
    case undefined:
    case "-h":
    case "--help":
      console.log(
        "cairn thread create --type <T> --title <title> [--subtype <s>] [--priority 0-3] [--state open|blocked|done]\n" +
          "cairn thread list [--state open|done] [--type T]\n" +
          "cairn thread show <id>\n" +
          "cairn thread close <id> [--note <text>]",
      );
      return;
    default:
      throw new Error(`unknown thread subcommand: ${sub}`);
  }
}

async function create(args: string[]) {
  const { flags } = parseFlags(args);
  if (!flags.type) throw new Error("--type is required");
  if (!flags.title) throw new Error("--title is required");
  await withEngine(async (engine) => {
    const t = await engine.createThread({
      type: flags.type as ThreadType,
      subtype: typeof flags.subtype === "string" ? flags.subtype : undefined,
      title: flags.title as string,
      priority: flags.priority ? Number(flags.priority) : undefined,
      state: flags.state as ThreadState | undefined,
      currentState: typeof flags["current-state"] === "string" ? (flags["current-state"] as string) : undefined,
    });
    console.log(`${c.ok("created")} ${t.id}`);
    console.log(c.dim(`  ${t.title}`));
  });
}

async function list(args: string[]) {
  const { flags } = parseFlags(args);
  await withEngine(async (engine) => {
    const threads = await engine.listThreads({
      state: (flags.state as ThreadState | undefined) ?? undefined,
      type: (flags.type as ThreadType | undefined) ?? undefined,
    });
    if (threads.length === 0) {
      console.log(c.dim("(no threads)"));
      return;
    }
    for (const t of threads) {
      const ttag = `${t.type}${t.subtype ? "/" + t.subtype : ""}`;
      console.log(`  ${c.accent(t.id)}  ${c.dim(`[${ttag}, ${t.state}, p${t.priority}, ${humanDate(t.updatedAt)}]`)}`);
      console.log(`    ${t.title}`);
    }
  });
}

async function show(args: string[]) {
  const id = args[0];
  if (!id) throw new Error("cairn thread show <id>");
  await withEngine(async (engine) => {
    const t = await engine.getThread(id);
    if (!t) throw new Error(`thread not found: ${id}`);
    console.log(c.head(t.title));
    console.log(c.dim(`  id: ${t.id}`));
    console.log(c.dim(`  ${t.type}${t.subtype ? "/" + t.subtype : ""} | ${t.state} | p${t.priority}`));
    console.log(c.dim(`  opened ${humanDate(t.openedAt)}, updated ${humanDate(t.updatedAt)}`));
    if (t.currentState) {
      console.log("");
      console.log(t.currentState);
    }
    const pending = await engine.pendingCommitments({ threadId: t.id });
    if (pending.length) {
      console.log("");
      console.log(c.head("Commitments:"));
      for (const p of pending) {
        const arrow = p.direction === "outbound" ? "→" : "←";
        console.log(`  ${arrow} ${p.description}  ${c.dim(`(due ${humanDate(p.dueAt)})`)}`);
      }
    }
    const ledger = await engine.getLedger(t.id, 10);
    if (ledger.length) {
      console.log("");
      console.log(c.head("Recent ledger:"));
      for (const l of ledger) {
        console.log(`  ${c.dim(humanDate(l.at))}  ${l.kind.padEnd(11)}  ${l.summary}`);
      }
    }
    const artifacts = await engine.listArtifacts(t.id);
    if (artifacts.length) {
      console.log("");
      console.log(c.head("Artifacts:"));
      for (const a of artifacts) {
        console.log(
          `  ${c.accent(a.id)}  ${a.kind}  v${a.version}  ${c.dim(humanDate(a.createdAt))}  "${a.title}"`,
        );
      }
    }
  });
}

async function close(args: string[]) {
  const { positional, flags } = parseFlags(args);
  const id = positional[0];
  if (!id) throw new Error("cairn thread close <id>");
  await withEngine(async (engine) => {
    await engine.closeThread(id, typeof flags.note === "string" ? flags.note : undefined);
    console.log(`${c.ok("closed")} ${id}`);
  });
}
