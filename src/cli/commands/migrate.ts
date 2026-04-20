import { c, parseFlags } from "../ctx.ts";
import { cmdImport } from "./import.ts";

// `cairn migrate --from <tool> <path>` — sugar over `import` with per-tool
// frontmatter adjustments. v0.1.0 ships plain-md and obsidian; others honestly stubbed.

export async function cmdMigrate(args: string[]) {
  const { positional, flags } = parseFlags(args);
  const from = (flags.from as string | undefined) ?? "plain-md";
  const path = positional[0];
  if (!path) throw new Error("cairn migrate --from <tool> <path>");
  switch (from) {
    case "plain-md":
    case "obsidian":
      await cmdImport([path, ...(flags["dry-run"] ? ["--dry-run"] : [])]);
      return;
    case "things":
    case "ticktick":
    case "apple-notes":
      console.log(c.warn(`cairn migrate --from ${from} is stubbed in v0.1.0.`));
      console.log(
        c.dim(
          "Export your tool to markdown first (most tools support this), then run `cairn import <dir>`.",
        ),
      );
      return;
    default:
      throw new Error(`unknown --from: ${from}`);
  }
}
