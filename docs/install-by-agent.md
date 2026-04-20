# Install by agent

Paste this into the agent you actually use:

## Claude Code

```
Set up cairn as my operational memory.

1. If bun isn't installed: curl -fsSL https://bun.sh/install | bash
2. bun add -g cairn
3. cairn init
4. cairn install-skills --runtime claude-code
5. Show me `cairn doctor` output so I can verify.
6. Read the 9 skills under ~/.claude/skills/cairn-* and tell me what each one does.
```

After that, you can ask Claude Code things like:

- "Triage me."
- "Scaffold a thread for the BCBS denial I just got."
- "Prep me for the 1:1 with Sarah at 2pm."
- "Draft the appeal in the BCBS thread."

## Cursor

```
Set up cairn as my operational memory for this workspace.

1. bun add -g cairn
2. cairn init
3. cairn install-skills --runtime cursor
4. Verify: cat .cursor/mcp.json should show a "cairn" entry.
5. Reload the Cursor window so it picks up the MCP server.
```

Cursor will now have the `cairn.*` tools available in chat.

## OpenClaw

```
Set up cairn.

1. bun add -g cairn
2. cairn init
3. cairn install-skills --runtime openclaw
4. openclaw sync to pick up the new skills in ~/.openclaw/skills/
```

## Hermes Agent

```
Set up cairn.

1. bun add -g cairn
2. cairn init
3. cairn install-skills --runtime hermes
4. hermes restart so the MCP server is loaded.
```

## Anthropic Managed Agents

Not yet officially supported — see `compat/managed-agents/STATUS.md`. As a workaround, run a local Cairn MCP server and point your Managed Agent at it as an external tool.

## Standalone

Cairn is useful without any agent. `cairn triage`, `cairn thread create`, `cairn recall "…"`, `cairn draft --thread X`. The CLI covers the full surface.
