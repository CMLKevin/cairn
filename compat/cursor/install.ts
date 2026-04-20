import { registerOne } from "../../src/mcp/register.ts";

export function install(opts: { repoRoot: string; serveCmd: string[] }) {
  return registerOne("cursor", opts);
}
