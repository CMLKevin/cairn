import { c, parseFlags } from "../ctx.ts";

// The `sync` CLI is a thin façade. Real sync is delegated to the host agent's
// connectors (email, calendar, slack), orchestrated by skills/sync/SKILL.md.
// We stub a dry-run here that emits a usable plan — never pretend to have
// pulled messages we haven't pulled.

export async function cmdSync(args: string[]) {
  const { flags } = parseFlags(args);
  const from = (flags.from as string | undefined) ?? "calendar";
  const dry = flags["dry-run"] === true;
  console.log(c.head(`cairn sync --from ${from}${dry ? " --dry-run" : ""}`));
  console.log("");
  console.log(
    c.dim(
      [
        "Cairn does not ship its own email/calendar/slack client. Sync is performed",
        "through the host agent's connectors — see skills/sync/SKILL.md for the",
        "protocol (which ledger kinds to append, when to create a new thread vs.",
        "append to existing).",
      ].join("\n"),
    ),
  );
  console.log("");
  console.log(
    c.dim(
      from === "calendar"
        ? "Ask your agent: 'run the cairn sync skill against my calendar for the last 30 days.'"
        : from === "email"
          ? "Ask your agent: 'run the cairn sync skill against my inbox, unread only.'"
          : from === "slack"
            ? "Ask your agent: 'run the cairn sync skill against slack DMs from this week.'"
            : `Ask your agent to run the cairn sync skill against ${from}.`,
    ),
  );
  console.log("");
  if (dry) {
    console.log(
      c.dim(
        "(no-op in dry-run: the CLI cannot read your mail; the agent orchestration does.)",
      ),
    );
  }
}
