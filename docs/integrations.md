# Integrations

Cairn is not an email client or a calendar client. It depends on the host agent's connectors for external data. This document lists how Cairn *uses* common integrations, not how to set up the underlying OAuth.

## Calendar (Google, Outlook, Apple)

Cairn's `sync` skill reads calendar events via the host agent's calendar connector. For each event:

- Create or match a thread for recurring meetings (`work.1on1.<slug>`).
- Append `kind=event` ledger entries with attendee list and subject.
- If the event has a doc/notes field, ingest it as `kind=event, source=calendar`.

## Email (Gmail, Outlook)

- Incoming bureaucratic documents (denials, notices, invoices) auto-create threads when confidence is high.
- Everything else appends to existing threads by subject+participant matching.
- Idempotence on message-id.
- See `skills/sync/SKILL.md` for the auto-create criteria.

## Slack / Telegram / Teams

- DMs append to the matched thread for the counterpart.
- Channel messages are not ingested by default (too noisy). Opt-in per channel.

## Linear / GitHub / Jira

- Issues and PRs ingest as `kind=event` with metadata pointing at the source url.
- Useful for `work.project.<slug>` threads.

## LLM providers

- OpenAI — embeddings (default). `OPENAI_API_KEY`.
- Anthropic — for draft generation via the agent runtime; Cairn itself does not call the Anthropic API in v0.1.0.
- Provider-neutral — Vercel AI Gateway, Cloudflare AI Gateway, etc. Set `CAIRN_EMBED_PROVIDER=openai` with your gateway base URL (roadmap).

## What Cairn will not integrate

- **Ad platforms.** No.
- **HR SaaS that claims to "analyze wellbeing."** No.
- **Tools that gate export behind a paywall.** Cairn imports from plain markdown and open formats. If your current tool won't export, that is a problem with your current tool.
