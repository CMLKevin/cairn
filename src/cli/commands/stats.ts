import { c, withEngine } from "../ctx.ts";

export async function cmdStats(_args: string[]) {
  await withEngine(async (engine) => {
    const s = await engine.stats();
    console.log(c.head("cairn stats"));
    console.log(`  threads:     ${s.threads.total}  (open ${s.threads.open} / done ${s.threads.done} / archived ${s.threads.archived})`);
    console.log(`  commitments: pending ${s.commitments.pending} / overdue ${s.commitments.overdue} / resolved ${s.commitments.resolved}`);
    console.log(`  people:      ${s.people}`);
    console.log(`  artifacts:   ${s.artifacts}`);
    console.log(`  vault:       ${s.vaultItems}`);
    console.log(`  ledger:      ${s.ledgerEntries}`);
    console.log(`  db:          ${Math.ceil(s.dbSizeBytes / 1024)} KB`);
  });
}
