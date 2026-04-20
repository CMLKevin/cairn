import { c, humanDate, withEngine } from "../ctx.ts";

export async function cmdTriage(_args: string[]) {
  await withEngine(async (engine) => {
    const today = new Date().toISOString().slice(0, 10);
    const allPending = await engine.pendingCommitments({});
    const now = Date.now();
    const overdue = allPending.filter((c) => c.dueAt && new Date(c.dueAt).getTime() < now);
    const dueToday = allPending.filter(
      (c) => c.dueAt && c.dueAt.slice(0, 10) === today && new Date(c.dueAt).getTime() >= now,
    );
    const upcoming = allPending
      .filter((c) => c.dueAt && c.dueAt.slice(0, 10) > today)
      .slice(0, 5);

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const moved = await engine.listThreads({ state: "open", updatedSince: since, limit: 10 });

    console.log(c.head(`Today — ${today}`));
    console.log("");

    console.log(`${c.head("Overdue")} (${overdue.length})`);
    if (overdue.length === 0) {
      console.log(c.dim("  — nothing overdue."));
    } else {
      for (const cm of overdue) {
        const days = Math.round((now - new Date(cm.dueAt!).getTime()) / (86400e3));
        console.log(
          `  ${c.bad("!")} ${cm.description}  ${c.dim(`(thread ${cm.threadId}, ${days}d past due)`)}`,
        );
      }
    }
    console.log("");

    console.log(`${c.head("Due today")} (${dueToday.length})`);
    if (dueToday.length === 0) {
      console.log(c.dim("  — nothing due today."));
    } else {
      for (const cm of dueToday) {
        console.log(`  ${c.accent("•")} ${cm.description}  ${c.dim(`(thread ${cm.threadId})`)}`);
      }
    }
    console.log("");

    console.log(`${c.head("Moved since yesterday")} (${moved.length})`);
    if (moved.length === 0) {
      console.log(c.dim("  — no recent activity."));
    } else {
      for (const t of moved) {
        console.log(
          `  ${c.accent("•")} ${t.title}  ${c.dim(`[${t.type}${t.subtype ? "/" + t.subtype : ""}, p${t.priority}, updated ${humanDate(t.updatedAt)}]`)}`,
        );
      }
    }
    console.log("");

    if (upcoming.length > 0) {
      console.log(`${c.head("Coming up")}`);
      for (const cm of upcoming) {
        console.log(`  ${c.dim("·")} ${cm.description}  ${c.dim(`(due ${humanDate(cm.dueAt)})`)}`);
      }
      console.log("");
    }

    if (overdue.length === 0 && dueToday.length === 0 && moved.length === 0) {
      console.log(c.dim("Nothing on you. That's allowed."));
    }
  });
}
