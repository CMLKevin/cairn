import { c, humanDate, parseFlags, withEngine } from "../ctx.ts";

// The CLI draft command creates a scaffolded artifact that an agent can then
// refine. It does not call out to an LLM — the `draft` skill does. The idea is
// that running `cairn draft --thread X --kind appeal` lays down a template
// grounded in the ledger, which your agent can then rewrite in your voice.

const TEMPLATES: Record<string, (ctx: DraftCtx) => string> = {
  draft_email: emailTemplate,
  email: emailTemplate,
  appeal: appealTemplate,
  draft_appeal: appealTemplate,
  brief: briefTemplate,
  message: messageTemplate,
  memo: briefTemplate,
};

interface DraftCtx {
  threadTitle: string;
  threadId: string;
  recipient?: string;
  bullets: string[];
  openCommitments: string[];
}

export async function cmdDraft(args: string[]) {
  const { flags } = parseFlags(args);
  if (!flags.thread) throw new Error("--thread <id> is required");
  const kind = ((flags.kind as string) ?? "draft_email").toLowerCase();
  const tpl = TEMPLATES[kind] ?? TEMPLATES.draft_email;
  await withEngine(async (engine) => {
    const t = await engine.getThread(flags.thread as string);
    if (!t) throw new Error(`thread not found: ${flags.thread}`);
    const ledger = await engine.getLedger(t.id, 12);
    const pending = await engine.pendingCommitments({ threadId: t.id });
    const ctx: DraftCtx = {
      threadTitle: t.title,
      threadId: t.id,
      recipient: typeof flags.to === "string" ? (flags.to as string) : undefined,
      bullets: ledger.slice(0, 5).map((l) => `${humanDate(l.at)} — ${l.summary}`),
      openCommitments: pending.map((p) => `${p.direction === "outbound" ? "→" : "←"} ${p.description}`),
    };
    const body = tpl!(ctx);
    const saved = await engine.saveArtifact({
      threadId: t.id,
      kind: kind.startsWith("draft_") ? kind : `draft_${kind}`,
      title: typeof flags.title === "string" ? (flags.title as string) : `${t.title} — draft`,
      body,
      createdBy: "cli:draft",
    });
    console.log(`${c.ok("drafted")} ${saved.id}  ${c.dim(saved.kind + " v" + saved.version)}`);
    console.log("");
    console.log(body);
  });
}

function emailTemplate(ctx: DraftCtx): string {
  return [
    `Subject: ${ctx.threadTitle}`,
    "",
    ctx.recipient ? `Hi ${ctx.recipient},` : `Hi,`,
    "",
    `Following up on ${ctx.threadTitle}. The current state:`,
    "",
    ...ctx.bullets.map((b) => `- ${b}`),
    "",
    ctx.openCommitments.length ? "Open items:" : "",
    ...ctx.openCommitments.map((b) => `- ${b}`),
    "",
    `Let me know what you need from me to move this forward.`,
    "",
    `Thanks,`,
    "",
    `(draft — refine in your voice before sending)`,
  ]
    .filter((l) => l !== "")
    .join("\n");
}

function appealTemplate(ctx: DraftCtx): string {
  return [
    `RE: ${ctx.threadTitle}`,
    "",
    `To whom it may concern:`,
    "",
    `I am writing to formally appeal the determination referenced above. This appeal is submitted within the applicable appeal window and in good faith.`,
    "",
    `Background (from the ledger):`,
    ...ctx.bullets.map((b) => `- ${b}`),
    "",
    `Grounds for appeal:`,
    `- [ ] medical necessity supported by treating provider`,
    `- [ ] documentation previously submitted and on file`,
    `- [ ] relevant regulatory basis: [insert applicable regulation]`,
    "",
    `I request that this appeal be expedited where applicable. I am available to provide any additional documentation required.`,
    "",
    `Respectfully,`,
    "",
    `(draft — verify all clinical/regulatory citations before sending)`,
  ].join("\n");
}

function briefTemplate(ctx: DraftCtx): string {
  return [
    `# Brief — ${ctx.threadTitle}`,
    "",
    `## What's actually going on`,
    ``,
    `<one paragraph, cite the ledger>`,
    "",
    `## Where we left off`,
    ...ctx.bullets.map((b) => `- ${b}`),
    "",
    ctx.openCommitments.length ? "## Open commitments" : "",
    ...ctx.openCommitments.map((b) => `- ${b}`),
    "",
    `## Three things you might say`,
    `1. `,
    `2. `,
    `3. `,
  ].join("\n");
}

function messageTemplate(ctx: DraftCtx): string {
  return [
    `${ctx.recipient ? ctx.recipient + " — " : ""}quick update on ${ctx.threadTitle}.`,
    "",
    ...ctx.bullets.slice(0, 3).map((b) => `• ${b}`),
    "",
    ctx.openCommitments[0] ? `next: ${ctx.openCommitments[0]}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}
