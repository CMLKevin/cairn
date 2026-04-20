# Cairn

Operational memory for people whose working memory can't hold it. Local-first. Agent-native. Unashamed.

```
       .
      /.\
     /...\
    /.....\
    -------
```

## What a Cairn is

A cairn is a stack of stones you leave on a trail so the next person — or the next version of you, on the way back down — doesn't have to figure out where it goes. They are mutual aid as infrastructure. Small. Specific. Sufficient.

Cairn is that, in code. It is the persistent, agent-accessible, local-first state layer that holds everything a leaky working memory can't: the pending appeal, the half-promised deliverable, the who-said-what, the three different drafts of the hard email.

It runs on your machine. Your agent talks to it over MCP. You talk to your agent.

## Why this exists

The bureaucracies that run our lives — insurance, legal, administrative, interpersonal — were not designed for the cognition of the people who built modern software. Every day, in tech specifically, we lose hours to denied prior-auths living in unopened PDFs, to 1:1 prep we couldn't get to, to the third time this quarter we forgot we already negotiated a deadline extension. The cost compounds. The tooling does not exist.

Agent runtimes — Claude Code, OpenClaw, Hermes, Cursor, Anthropic Managed Agents — made the infrastructure real in 2026. Cairn is what we built on top of it for ourselves and are shipping to anyone who needs it.

We are writing this in first-person plural because we built it because we needed it. We are neurodivergent people in the tech sector. Cairn is not a disability aid. It is the operational memory that happens to be essential if your working memory is noisy.

## Try it: your life, searchable in 90 seconds

Three acts.

**Act 1 — discovery.**

```
$ cairn init
~/.cairn/cairn.db  (created, 44 KB)
~/.cairn/vault/    (created, 0 items)
~/.cairn/keys/     (created, mode 0600)
Embedder: not configured (set ANTHROPIC_API_KEY or OPENAI_API_KEY for hybrid search)
```

**Act 2 — import.**

```
$ cairn sync --from calendar --dry-run
Would create threads:
  work.1on1.sarah-okafor-weekly
  medical.prior-auth.bcbs-2026-04-dexilant
  legal.lease.renewal-2026
  ...
$ cairn sync --from calendar
14 threads created. 23 ledger entries appended. 4 commitments auto-detected.
```

**Act 3 — first use.**

```
$ cairn triage

Today — 2026-04-21

Overdue (1):
  medical.prior-auth.bcbs-2026-04-dexilant — denial letter received 2026-04-11,
  appeal window closes 2026-04-30 (9 days).
  Last touch: 2026-04-11. No draft yet.

Due today (2):
  work.perf.q1-self-review — self-review due EOD.
  work.1on1.sarah-okafor-weekly — prep pending for 2pm.

Active threads with movement since yesterday (3):
  legal.lease.renewal-2026 — landlord replied yesterday, not read.
  ...

What to do:
  • Open medical.prior-auth.bcbs-2026-04-dexilant. Draft the appeal.
  • 30 min: self-review.
  • 15 min before 2pm: run `cairn prep sarah-okafor-weekly`.
```

No scores. No streaks. No confetti. Just the thing in front of you.

## Install

Prereqs:

| requirement | version |
|---|---|
| bun | `>= 1.1` |
| node | optional (if you prefer npm) |
| macOS / Linux / WSL | any recent |

Four paths:

### (a) Paste this to your agent

```
Set up cairn as my operational memory. I need you to:

1. Install Bun if it isn't installed: curl -fsSL https://bun.sh/install | bash
2. Install cairn globally: bun add -g cairn
3. Run: cairn init
4. Run: cairn install-skills
5. Run: cairn sync --from calendar --dry-run and show me what threads you'd create
6. After I confirm, run cairn sync --from calendar and then cairn triage
7. Read the 9 skill files under ~/.cairn/skills/ and confirm you can call the cairn MCP tools
```

### (b) Claude Code

```
bun add -g cairn
cairn init
cairn install-skills --runtime claude-code
```

This writes an MCP server entry to `~/.claude/mcp_config.json` and symlinks the skill files where Claude Code expects them.

### (c) Cursor

```
bun add -g cairn
cairn init
cairn install-skills --runtime cursor
```

This writes to `.cursor/mcp.json` in the current workspace.

### (d) Standalone CLI

Cairn is useful on its own without an agent. The full CLI surface works against the same database. `cairn triage`, `cairn thread list`, `cairn recall "foo"`.

## The knowledge model

Four tables do most of the work.

- **Threads** — the unit of operational state. Every situation you're navigating is a thread. Medical, work, legal, financial, personal, creative.
- **People** — the humans attached to threads. Learned tone profiles over time.
- **Commitments** — explicit, trackable promises. Outbound ("I owe Sarah a draft") or inbound ("HR owes me a decision").
- **Ledger** — append-only event log per thread. Never edited. The evidence trail.

Plus: **Artifacts** (drafts, letters, briefs), **Vault** (encrypted files — denial PDFs, scans, sensitive docs), **Chunks** (for vector search).

Worked example — a real thread, anonymized, from our own data:

```yaml
id: medical.prior-auth.bcbs-2026-04
title: BCBS prior-auth for dexlansoprazole 60mg
type: medical
subtype: prior-auth
state: open
priority: 2
stakeholders: [sarah-okafor-md, bcbs-utilization-mgmt]
commitments:
  - outbound: file level-2 appeal | due 2026-04-30
  - inbound:  clinical notes from Sarah | overdue 3d
ledger:
  2026-04-08: initial Rx submitted
  2026-04-10: denial received — medical-necessity
  2026-04-11: appeal intent noted
  2026-04-19: peer-to-peer requested
artifacts:
  - draft_appeal.v3.md (pending review)
```

The thread knows what it is. The agent reads it. The draft cites the ledger. When you read `triage` tomorrow, the numbers still add up.

Full model in [docs/thread-model.md](docs/thread-model.md).

## How recall works

Hybrid search, always local.

```
             ┌────────────┐
             │  your q    │
             └──────┬─────┘
                    │
         ┌──────────┴──────────┐
         │                     │
    ┌────▼─────┐         ┌─────▼────┐
    │  FTS5    │         │ sqlite-  │
    │ keyword  │         │ vec ANN  │
    └────┬─────┘         └─────┬────┘
         │                     │
         └──────────┬──────────┘
                    │
              ┌─────▼─────┐
              │ RRF fuse  │   score = Σ 1/(60 + rank_i)
              └─────┬─────┘
                    │
              ┌─────▼─────┐
              │ cited hits│
              └───────────┘
```

Without an embedding API key, search still works — keyword-only. You don't need the cloud for this to be useful.

## MCP tools

See [docs/mcp-tools.md](docs/mcp-tools.md) — auto-generated from the registered Zod schemas.

## The nine skills

| skill | one-line | primary MCP tools |
|---|---|---|
| `scaffold` | new situation → thread + stakeholders + first artifact | `thread.create`, `person.upsert`, `commitment.add`, `ledger.append`, `artifact.save` |
| `triage` | daily briefing, overdue first | `commitment.pending`, `thread.list`, `ledger.get` |
| `prep` | ≤250-word brief before a meeting | `person.get`, `thread.get`, `recall.hybrid` |
| `draft` | outgoing artifact in your voice, grounded in the ledger | `thread.get`, `artifact.save`, `recall.hybrid` |
| `recall` | hybrid search, cited | `recall.hybrid` |
| `flag` | pre-send annotations on your patterns | `artifact.get` |
| `sync` | pull email/calendar/slack into threads | `thread.create`, `ledger.append` |
| `keepalive` | body-double pattern, no gamification | `signal.push`, `signal.pull` |
| `curate` | weekly cleanup, contradiction surfacing | `thread.list`, `ledger.get`, `thread.close` |

Skills are verbs, not nouns. [docs/skills-are-verbs.md](docs/skills-are-verbs.md) explains why.

## Compat matrix

| runtime | status |
|---|---|
| Claude Code | supported |
| Cursor | supported |
| OpenClaw | supported |
| Hermes Agent | supported |
| Anthropic Managed Agents | tracked in [#1](https://github.com/cairn/cairn/issues/1) — API not yet stable |

## Philosophy, briefly

Cairn is not a wellness brand and not a productivity cult. It holds state for you while you do the work that only you can do. The long version is in [MANIFESTO.md](MANIFESTO.md).

## What this isn't

- Not a medical device.
- Not a therapist.
- Not a lawyer.
- Not a replacement for a human in a decision that matters.
- Not a productivity tracker. There are no streaks. There are no scores. There will not be.

## License

MIT.
