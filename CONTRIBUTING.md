# Contributing

We welcome issues and PRs. This is a project for a specific audience; contributions that move it toward a generic productivity tool will be politely declined.

## Getting set up

```
git clone <this repo>
cd cairn
bun install
bun test
```

## Branches and commits

- Branch from `main`.
- Conventional commits: `feat(engine): ...`, `fix(mcp): ...`, `docs: ...`, `chore: ...`, `test: ...`.
- Keep commits focused. A PR that mixes a schema change with a docs rewrite will be asked to split.

## Before you open a PR

- `bun test` passes.
- `bun run typecheck` passes.
- `bun run lint` passes.
- `bun run validate-skills` passes if you touched anything in `skills/`.
- If you added or renamed an MCP tool, the mirroring CLI command exists, and vice versa. The drift test in CI will otherwise fail.

## What we're looking for

- Bugfixes. Always.
- New compat shims for agent runtimes we don't yet support.
- Skill improvements: templates for thread types we haven't covered (appeals, grievances, custody, benefits, etc.). Ground them in real documents.
- Tone profile learning.
- Better imports from popular PKM tools (Obsidian, Things, TickTick, Apple Notes, Logseq).

## What we're not looking for

- Gamification, streaks, scores, "productivity insights."
- Cloud-first features without a local-first equivalent.
- Wellness language in UI copy or docs.
- A "community features" layer.
- Telemetry of any kind.

## Voice

The README and MANIFESTO set the voice. If you're writing user-facing copy, match it: specific over abstract, first-person plural where earned, dry, direct, no softening. If in doubt, read `MANIFESTO.md` first.

## Code of Conduct

Be good to each other. Disagreements about design are welcome. Making this hostile to the people it's for is not.
