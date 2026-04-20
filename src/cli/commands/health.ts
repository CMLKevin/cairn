import { c, withEngine } from "../ctx.ts";

export async function cmdHealth(_args: string[]) {
  await withEngine(async (engine) => {
    const h = await engine.health();
    console.log(c.head("cairn health"));
    console.log(`  schema: ${h.schemaVersion}`);
    console.log(`  fts:    ${h.ftsEnabled ? c.ok("on") : c.bad("off")}`);
    console.log(`  vector: ${h.vectorEnabled ? c.ok("on") : c.warn("off — keyword-only")}`);
    console.log(`  vault:  ${h.vaultWritable ? c.ok("writable") : c.bad("not writable")}`);
    if (h.issues.length) {
      console.log("");
      console.log(c.dim("notes:"));
      for (const i of h.issues) console.log(c.dim(`  • ${i}`));
    }
    process.exit(h.ok ? 0 : 1);
  });
}
