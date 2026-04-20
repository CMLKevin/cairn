// Anthropic Managed Agents — launched April 9, 2026. SKILL.md semantics are
// compatible; the registration API for MCP server attachment is not yet stable
// as of 2026-04-21. Stub registers nothing and returns a human-readable note
// pointing at STATUS.md.
import { registerOne } from "../../src/mcp/register.ts";

export function install(opts: { repoRoot: string; serveCmd: string[] }) {
  return registerOne("managed-agents", opts);
}
