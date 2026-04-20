import { readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";
import matter from "gray-matter";
import { c, parseFlags, withEngine } from "../ctx.ts";
import type { ThreadType } from "../../engine/types.ts";
import { slugify } from "../../engine/validate.ts";

// Bulk markdown import. Each file becomes a thread; frontmatter drives type,
// subtype, state, priority. Unrecognized files are skipped (we don't guess).

export async function cmdImport(args: string[]) {
  const { positional, flags } = parseFlags(args);
  const dir = positional[0];
  if (!dir) throw new Error("cairn import <directory>");
  const files = walk(dir).filter((f) => extname(f).toLowerCase() === ".md");
  if (files.length === 0) {
    console.log(c.dim("(no .md files found)"));
    return;
  }
  const dry = flags["dry-run"] === true;
  await withEngine(async (engine) => {
    let n = 0;
    for (const f of files) {
      const raw = readFileSync(f, "utf8");
      const { data, content } = matter(raw);
      const type = (data.type as ThreadType | undefined) ?? "other";
      const title = (data.title as string | undefined) ?? baseTitle(f);
      const id = (data.id as string | undefined) ?? slugify(`${type}-${title}`);
      if (dry) {
        console.log(`  ${c.dim("would create")} ${id}  ${c.dim(relative(dir, f))}`);
      } else {
        await engine.createThread({
          id,
          type,
          subtype: (data.subtype as string | undefined) ?? undefined,
          title,
          state: (data.state as any) ?? "open",
          priority: (data.priority as number | undefined) ?? 0,
          currentState: content.trim(),
          frontmatter: data,
        });
        console.log(`  ${c.ok("created")} ${id}`);
      }
      n++;
    }
    console.log("");
    console.log(c.dim(`${n} file(s) ${dry ? "would be imported" : "imported"}.`));
  });
}

function baseTitle(path: string): string {
  const base = path.split("/").pop() ?? path;
  return base.replace(/\.md$/i, "").replace(/[-_]/g, " ");
}

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}
