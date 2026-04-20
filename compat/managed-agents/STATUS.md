# Anthropic Managed Agents — status

**As of 2026-04-21**: SKILL.md semantics are compatible with Managed Agents (the file format Anthropic uses is the cross-runtime standard Cairn ships against). However, the API for registering an external MCP server alongside a Managed Agents deployment is not yet stable. We are tracking this in [#1](https://github.com/cairn/cairn/issues/1).

When the API ships, this directory's `install.ts` will:

1. Authenticate against the Managed Agents control plane.
2. Register the `cairn` MCP server attached to the user's agent.
3. Upload the skills bundle.

Until then, Cairn works with Managed Agents only if the user runs their own local MCP server and configures the Managed Agent to call it. Document as a workaround; do not claim support.
