# Writing skills

A Cairn skill is a single `SKILL.md` file with YAML frontmatter and a markdown body. The body instructs an agent on which MCP tools to call, in what order, with what inputs — not how to implement logic.

## Frontmatter (required)

```yaml
---
name: <verb>                    # must match directory name
description: <one sentence>     # shown in skill pickers
version: 0.1.0
runtimes: [claude-code, cursor, openclaw, hermes, managed-agents]
tags: [daily, briefing]         # optional
requires:
  tools: [commitment.pending, thread.list]
  env: [OPENAI_API_KEY]         # optional
---
```

## Body structure (recommended)

1. `## When to invoke` — trigger phrases, user states, and explicit non-triggers.
2. `## What to do` — numbered steps. Each step cites the MCP tool with example input.
3. `## Hard rules` — forbidden behaviors. Be specific. "Never auto-close a thread with an active overdue commitment" beats "be careful with closures."
4. `## Example` — at least one realistic end-to-end example, anonymized.
5. Optional appendix — templates, tone rules, type-specific behavior.

## Length

Aim for 300–800 words. Longer is permitted for skills with many template directives (`scaffold`, `draft`); shorter is permitted for skills that are mostly "call tool X" (`triage`).

## Style

- Second person or imperative voice ("Call `thread.get` with id X").
- Match the Cairn brand voice. Direct, specific, first-person plural where the project itself speaks.
- No wellness register. No motivational openers.
- No emojis in skill bodies.
- Cite MCP tools as `\`tool.name\``.

## Validation

Run `bun run scripts/validate-skill.ts skills/<name>` before committing. CI runs it on every PR touching `skills/`.

## Shipping a new skill

1. `bun run scripts/new-skill.ts <name> "<one-line>"` scaffolds the directory.
2. Edit `skills/<name>/SKILL.md`.
3. Update the skill table in `README.md`.
4. `bun run validate-skills`.
5. Open a PR.

## What belongs in a skill vs. the engine

- Engine = nouns, storage, retrieval, validation, encryption.
- MCP = surface over the engine, one-method-per-tool.
- Skill = a recipe of MCP calls with user-facing language.

If you find yourself wanting a skill to do something the engine can't, the engine probably needs a new method. Add it there, add the MCP tool, then write the skill that orchestrates it.
