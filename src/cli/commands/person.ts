import { c, parseFlags, withEngine } from "../ctx.ts";

export async function cmdPerson(args: string[]) {
  const sub = args[0];
  const rest = args.slice(1);
  switch (sub) {
    case "add":
    case "upsert":
      return add(rest);
    case "list":
      return list(rest);
    case "show":
      return show(rest);
    case undefined:
    case "-h":
    case "--help":
      console.log(
        `cairn person add "Display Name" [--id slug] [--relationship report] [--role "VP Eng"]\n` +
          `cairn person list [--relationship report]\n` +
          `cairn person show <id>`,
      );
      return;
    default:
      throw new Error(`unknown person subcommand: ${sub}`);
  }
}

async function add(args: string[]) {
  const { positional, flags } = parseFlags(args);
  const displayName = positional.join(" ");
  if (!displayName) throw new Error(`cairn person add "Display Name"`);
  await withEngine(async (engine) => {
    const p = await engine.upsertPerson({
      displayName,
      id: typeof flags.id === "string" ? flags.id : undefined,
      relationship: typeof flags.relationship === "string" ? flags.relationship : undefined,
      role: typeof flags.role === "string" ? flags.role : undefined,
      notes: typeof flags.notes === "string" ? flags.notes : undefined,
    });
    console.log(`${c.ok("upserted")} ${p.id}`);
  });
}

async function list(args: string[]) {
  const { flags } = parseFlags(args);
  await withEngine(async (engine) => {
    const ps = await engine.listPeople({
      relationship: typeof flags.relationship === "string" ? flags.relationship : undefined,
      q: typeof flags.q === "string" ? flags.q : undefined,
    });
    if (ps.length === 0) {
      console.log(c.dim("(no people)"));
      return;
    }
    for (const p of ps) {
      console.log(`  ${c.accent(p.id.padEnd(24))} ${p.displayName}  ${c.dim(p.role ? `(${p.role})` : "")}`);
    }
  });
}

async function show(args: string[]) {
  const id = args[0];
  if (!id) throw new Error("cairn person show <id>");
  await withEngine(async (engine) => {
    const p = await engine.getPerson(id);
    if (!p) throw new Error(`person not found: ${id}`);
    console.log(c.head(p.displayName));
    console.log(c.dim(`  id: ${p.id}`));
    if (p.role) console.log(c.dim(`  role: ${p.role}`));
    if (p.relationship) console.log(c.dim(`  relationship: ${p.relationship}`));
    if (p.notes) {
      console.log("");
      console.log(p.notes);
    }
  });
}
