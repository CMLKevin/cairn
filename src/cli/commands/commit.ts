import type { CommitmentDirection } from "../../engine/types.ts";
import { c, humanDate, parseFlags, withEngine } from "../ctx.ts";

export async function cmdCommit(args: string[]) {
  const sub = args[0];
  const rest = args.slice(1);
  switch (sub) {
    case "add":
      return add(rest);
    case "resolve":
      return resolve(rest);
    case "pending":
      return pending(rest);
    case undefined:
    case "-h":
    case "--help":
      console.log(
        `cairn commit add --thread <id> --what "send draft" [--due 2026-05-01] [--direction outbound|inbound] [--who <person-id>]\n` +
          `cairn commit resolve <id> [--note "shipped"]\n` +
          `cairn commit pending [--overdue-only] [--thread <id>]`,
      );
      return;
    default:
      throw new Error(`unknown commit subcommand: ${sub}`);
  }
}

async function add(args: string[]) {
  const { flags } = parseFlags(args);
  if (!flags.thread) throw new Error("--thread is required");
  if (!flags.what) throw new Error("--what is required");
  const direction = (flags.direction as string | undefined) ?? "outbound";
  if (direction !== "outbound" && direction !== "inbound") {
    throw new Error("--direction must be 'outbound' or 'inbound'");
  }
  await withEngine(async (engine) => {
    const cm = await engine.addCommitment({
      threadId: flags.thread as string,
      description: flags.what as string,
      direction: direction as CommitmentDirection,
      dueAt: typeof flags.due === "string" ? flags.due : undefined,
      counterpartyId: typeof flags.who === "string" ? flags.who : undefined,
    });
    console.log(`${c.ok("added")} ${cm.id}  ${c.dim(`(${cm.direction}, due ${humanDate(cm.dueAt)})`)}`);
  });
}

async function resolve(args: string[]) {
  const { positional, flags } = parseFlags(args);
  const id = positional[0];
  if (!id) throw new Error("cairn commit resolve <id>");
  await withEngine(async (engine) => {
    await engine.resolveCommitment(id, typeof flags.note === "string" ? flags.note : undefined);
    console.log(`${c.ok("resolved")} ${id}`);
  });
}

async function pending(args: string[]) {
  const { flags } = parseFlags(args);
  await withEngine(async (engine) => {
    const rows = await engine.pendingCommitments({
      overdueOnly: flags["overdue-only"] === true,
      threadId: typeof flags.thread === "string" ? flags.thread : undefined,
    });
    if (rows.length === 0) {
      console.log(c.dim("(no pending commitments)"));
      return;
    }
    for (const cm of rows) {
      const arrow = cm.direction === "outbound" ? "→" : "←";
      const due = cm.dueAt ? humanDate(cm.dueAt) : "—";
      const overdue = cm.dueAt && new Date(cm.dueAt).getTime() < Date.now();
      console.log(
        `  ${overdue ? c.bad("!") : c.accent("•")} ${arrow} ${cm.description}  ${c.dim(`[${cm.threadId}, due ${due}]`)}`,
      );
    }
  });
}
