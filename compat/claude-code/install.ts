// Claude Code compat. Entry point delegates to src/mcp/register.ts.
import { registerOne } from "../../src/mcp/register.ts";

export function install(opts: { repoRoot: string; serveCmd: string[] }) {
  return registerOne("claude-code", opts);
}
