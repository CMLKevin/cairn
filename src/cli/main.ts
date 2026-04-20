#!/usr/bin/env bun
// Cairn CLI entry. Every command has a corresponding MCP tool and vice versa.
// Drift enforced in test/drift.test.ts.

import pc from "picocolors";
import { cmdInit } from "./commands/init.ts";
import { cmdDoctor } from "./commands/doctor.ts";
import { cmdTriage } from "./commands/triage.ts";
import { cmdThread } from "./commands/thread.ts";
import { cmdPerson } from "./commands/person.ts";
import { cmdCommit } from "./commands/commit.ts";
import { cmdRecall } from "./commands/recall.ts";
import { cmdDraft } from "./commands/draft.ts";
import { cmdPrep } from "./commands/prep.ts";
import { cmdSync } from "./commands/sync.ts";
import { cmdImport } from "./commands/import.ts";
import { cmdStats } from "./commands/stats.ts";
import { cmdHealth } from "./commands/health.ts";
import { cmdServe } from "./commands/serve.ts";
import { cmdInstallSkills } from "./commands/install-skills.ts";
import { cmdMigrate } from "./commands/migrate.ts";
import { cmdExport } from "./commands/export.ts";

const USAGE = `cairn — operational memory for people whose working memory can't hold it

Usage:
  cairn <command> [options]

Commands:
  init                    Create ~/.cairn/cairn.db, vault, keys
  doctor                  Report engine, runtimes, API keys, disk usage
  serve                   Start the MCP server (stdio)
  install-skills          Register the MCP server + symlink skills into runtimes
  triage                  Today's briefing, overdue first
  thread create|list|show|close
  person add|list|show
  commit add|resolve|pending
  recall <query>          Hybrid search across everything
  prep <target>           ≤250-word brief before a meeting/message
  draft --thread <id>     Generate an outgoing artifact
  sync --from <src>       Pull from calendar/email/slack into threads
  import <dir>            Bulk markdown import
  stats                   Counts + db size
  health                  Schema/FTS/vector/vault check
  migrate --from <tool>   From obsidian, things, ticktick, apple-notes, plain-md
  export --dir <path>     Write full markdown mirror

Examples:
  cairn init
  cairn thread create --type medical --subtype prior-auth --title "BCBS dexlansoprazole"
  cairn commit add --thread medical.prior-auth.bcbs-... --what "file appeal" --due 2026-04-30
  cairn recall "what did I tell Sarah about the promo timeline"
  cairn triage
`;

const args = process.argv.slice(2);
const cmd = args[0];

try {
  switch (cmd) {
    case "init":
      await cmdInit(args.slice(1));
      break;
    case "doctor":
      await cmdDoctor(args.slice(1));
      break;
    case "serve":
      await cmdServe(args.slice(1));
      break;
    case "install-skills":
      await cmdInstallSkills(args.slice(1));
      break;
    case "triage":
      await cmdTriage(args.slice(1));
      break;
    case "thread":
      await cmdThread(args.slice(1));
      break;
    case "person":
      await cmdPerson(args.slice(1));
      break;
    case "commit":
      await cmdCommit(args.slice(1));
      break;
    case "recall":
      await cmdRecall(args.slice(1));
      break;
    case "prep":
      await cmdPrep(args.slice(1));
      break;
    case "draft":
      await cmdDraft(args.slice(1));
      break;
    case "sync":
      await cmdSync(args.slice(1));
      break;
    case "import":
      await cmdImport(args.slice(1));
      break;
    case "migrate":
      await cmdMigrate(args.slice(1));
      break;
    case "export":
      await cmdExport(args.slice(1));
      break;
    case "stats":
      await cmdStats(args.slice(1));
      break;
    case "health":
      await cmdHealth(args.slice(1));
      break;
    case "-h":
    case "--help":
    case undefined:
      console.log(USAGE);
      break;
    case "--version":
    case "-v":
      console.log("cairn 0.1.0");
      break;
    default:
      console.error(pc.yellow(`unknown command: ${cmd}`));
      console.error(USAGE);
      process.exit(2);
  }
} catch (e: any) {
  console.error(pc.red(`${e?.name ?? "error"}: ${e?.message ?? e}`));
  process.exit(1);
}
