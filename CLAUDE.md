# CLAUDE.md — guide for agents reading this repo

This file is for you, agent reading this repository with the intent to contribute, debug, or extend it.

## What Cairn is

A single coherent TypeScript library with four thin shells:

1. **Engine** — `src/engine/`. SQLite-backed, all the data logic.
2. **MCP server** — `src/mcp/`. Exposes engine as tools over stdio.
3. **CLI** — `src/cli/`. Thin wrapper over engine; mirrors MCP tools one-to-one.
4. **Skills** — `skills/*.md`. Instructions for agents on which MCP tools to call and in what order.

The engine is the product. MCP and CLI and skills are ways to reach it.

## Where to make changes

- **New data shape** → edit `src/engine/schema.sql`, add a migration in `src/engine/migrations/`, add types in `src/engine/types.ts`, add methods to `src/engine/engine.ts` interface and `src/engine/sqlite.ts` implementation.
- **New capability exposed to agents** → add a tool file in `src/mcp/tools/`, add the mirroring command in `src/cli/commands/`. CI will fail if these drift.
- **New skill** → add `skills/<verb>/SKILL.md`. Must pass `bun run validate-skills`. Body should orchestrate MCP tool calls; not reimplement logic.
- **New runtime support** → add `compat/<runtime>/install.ts`. Must register the MCP server and symlink skills.

## Invariants

- The ledger is append-only. Never `UPDATE` or `DELETE` from `ledger_entries` in normal flow.
- Every user-facing error message is plain language and actionable. No tracebacks in the CLI output.
- No outbound network calls from the MCP server except (a) user-set embedding API, (b) explicit `sync` with user-chosen sources.
- No telemetry. None. Not behind a flag.

## Testing

```
bun test
```

Drift tests in `test/drift.test.ts` enforce: every MCP tool has a CLI command and vice versa. Do not skip them.

## Style

- Voice is direct, specific, first-person plural. No wellness register. No emojis in docs.
- Code comments are rare and earn their place.
- `DECISIONS.md` logs every meaningful tradeoff; append, don't rewrite.

## Don't

- Do not add gamification, streaks, or productivity scoring. We mean this.
- Do not paper over the MCP STDIO threat model — `SECURITY.md` documents it honestly.
- Do not introduce a dependency on a cloud service that isn't already optional.
