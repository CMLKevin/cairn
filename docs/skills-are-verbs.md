# Skills are verbs

Most agent-skills ecosystems have a skill per noun: one for emails, one for calendars, one for notes. Cairn does not. Cairn has nine skills, all verbs: `scaffold`, `triage`, `prep`, `draft`, `recall`, `flag`, `sync`, `keepalive`, `curate`.

## Why

A noun-skill has to own a domain end-to-end. It has to know about storage, presentation, querying, and side effects. It duplicates logic across other skills that overlap. An "email skill" and a "calendar skill" end up reimplementing the same "who is this about" matching code.

A verb-skill is small. It expresses *what the agent should do on behalf of the user* and orchestrates MCP tool calls against the shared engine. The engine is the noun. The skills are the verbs. New data shape? One migration in the engine, and all skills that used the old fields continue to work.

## What this looks like in practice

A `draft` skill does not know what an email is. It knows: load a thread, load the ledger, load tone profile, produce an artifact. The skill body is 400 words of orchestration. The logic — embedding, FTS query, artifact versioning — lives in the engine, reached through MCP tools.

A `sync` skill does not know how to talk to Gmail or Google Calendar. It orchestrates: use the host agent's existing connector, dedupe by external id, append to the ledger. Cairn is not an email client; it is the memory layer that email clients happen to land into.

## Consequence

Adding a new capability usually means writing a new skill file, not a new MCP tool. Adding a new *data shape* means an engine migration and one or two new tools. This keeps the MCP surface small (≈25 tools) and composable.

If you find yourself wanting a noun-skill ("the insurance skill"), look at what verbs it would run — you'll probably find they are already covered by `scaffold` + `draft` + `sync` + `curate`. If there is a genuinely new verb, add it. We are not precious about nine.
