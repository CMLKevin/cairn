---
name: curate
description: Weekly maintenance — close stale threads, surface contradictions, prune orphan people, re-embed drifted threads.
version: 0.1.0
runtimes: [claude-code, cursor, openclaw, hermes, managed-agents]
tags: [maintenance, hygiene]
requires:
  tools: [thread.list, ledger.get, thread.close, thread.update, person.list, health.check]
---

# curate — weekly housekeeping

## When to invoke

- Weekly (user's choice of day).
- On request: "clean up cairn," "what's stale," "what's inconsistent."

## What to do

### 1. Health check

```
health.check {}
```

If `vectorEnabled: false` or `vaultWritable: false`, surface that first and stop. Housekeeping is not the priority; fixing the substrate is.

### 2. Stale thread pass

For each `type`, staleness window:

| type | stale after |
|---|---|
| `medical` | 60 days idle |
| `legal` | 90 days idle |
| `work` | 30 days idle |
| `financial` | 30 days idle |
| `personal` | 60 days idle |
| `creative` | 90 days idle |
| `other` | 60 days idle |

"Idle" means `updatedAt` older than the window. For each stale thread, call `ledger.get { limit: 3 }` to get recent context, then propose closure to the user:

```
stale: <title>
  last movement: <date> — <summary>
  pending commitments: <N> (list them)
  propose: close? archive? reopen with a ping?
```

**Do not auto-close**. User confirms.

### 3. Contradiction surfacing

For each open thread with `currentState` set:

- Compare `currentState` (the compiled understanding) against the last 5 ledger entries.
- If a ledger entry contains a decision or fact that the current_state does not reflect, surface as a contradiction.

Format:

```
<thread id>:
  current_state says: "..."
  but ledger:<n> on <date> says: "..."
  propose: update current_state? append note?
```

This is the single most valuable thing curate does. A stale `currentState` is how an agent ends up giving a user outdated context in `prep`.

### 4. Orphan people

```
person.list {}
```

For each, check if they have any ledger entries or are a counterparty to any thread. If not, and they haven't had an interaction in 180+ days, propose pruning. Do not auto-prune — user confirms. (People records are small; leaving stale ones around is fine. Only prune on request.)

### 5. Re-embed if drifted

For threads whose `content_hash` differs materially from the last embedded state (if that metadata exists), propose re-embedding. In v0.1.0 we do not track embedded-state hash precisely, so skip unless the engine exposes it in `stats()` later.

### 6. Summarize

One-page output:

```
## Curate — <date>

Stale (N):
  <list>

Contradictions (M):
  <list>

Orphan people (K):
  <list>

Nothing else needs doing.
```

If all sections are empty: `cairn is clean.` Nothing more.

## Hard rules

- **Never take destructive actions autonomously.** Close / archive / prune all require user confirmation.
- **Never rewrite history.** Contradictions are surfaced; the old ledger entry is never edited. If the user wants to update `currentState`, that's a `thread.update` — the ledger stays intact.
- **Never suggest closing a thread with an active overdue commitment.** Resolve or drop the commitment first.
- **Never hide something to reduce the maintenance list length.** The user needs to see all of it.
