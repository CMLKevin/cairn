---
name: triage
description: Produce the morning briefing — overdue first, then due-today, then recent movement. Never gamified.
version: 0.1.0
runtimes: [claude-code, cursor, openclaw, hermes, managed-agents]
tags: [daily, briefing, commitments]
requires:
  tools: [commitment.pending, thread.list, ledger.get]
---

# triage — daily "what's on me"

## When to invoke

- The user starts their day and asks "what's on me today" / "what's on deck" / "triage me."
- Run automatically at morning startup if the user has configured it in their agent.
- Not for deep planning. For surfacing what is in front of them, right now.

## What to do

Call three MCP tools, in order, then synthesize. Do not over-produce. The output budget is roughly 350 words. Never add motivational language. Never score anything.

### 1. Overdue (highest priority)

Call:

```
commitment.pending {"overdueOnly": true, "limit": 20}
```

For each result, report:

- description
- thread id it belongs to
- how many days overdue
- direction (outbound = you owe; inbound = they owe you — both matter, for different reasons)

If the list is empty, say so literally and move on. Do not pad.

### 2. Due today

Call:

```
commitment.pending {"dueBefore": "<today 23:59 in user local tz, ISO>", "limit": 20}
```

Filter client-side to exclude the overdue items you already listed. For each result, report description + thread id. No decorations.

### 3. Recent movement

Call:

```
thread.list {"state": "open", "updatedSince": "<24h ago ISO>", "limit": 10}
```

For each, optionally call `ledger.get` with `limit: 3` to surface the most recent entry. Report:

- thread title
- last ledger summary
- whether there's an unreviewed artifact (via `artifact.list`)

### 4. Synthesize

Output sections, in this order, in this tone:

```
Today — YYYY-MM-DD

Overdue (N):
  ! <description>  (thread <id>, Nd past due)

Due today (N):
  • <description>  (thread <id>)

Moved since yesterday (N):
  • <thread title>  — <last ledger summary>

What to do:
  • <one concrete suggestion per critical item, max 3>
```

If everything is empty, output: `Nothing on you. That's allowed.` Do not generate encouragement. Do not suggest starting something new.

## Hard rules

- Do **not** include streak counts, "productivity scores", or comparisons to previous days.
- Do **not** suggest "how to feel about" the day.
- Do **not** close threads, resolve commitments, or take actions. This is a read-only surface.
- If a thread has no priority set and the user has more than 5 open threads, do not invent priorities — order by updated_at.
- If the user asks for "what to do first", pick the one with the shortest appeal window, medical urgency, or legal deadline. When tied, pick the smallest.

## Appendix: thread-type triage rules

| type | overdue treatment |
|---|---|
| medical.prior-auth | always bubble to top — appeal windows are hard deadlines |
| medical.appeal | same |
| legal.letter | bubble if `due_at < 72h` |
| work.performance-review | bubble to "due today" on the day |
| work.1on1 | include in "moved" if the counterpart replied |
| financial.* | overdue if `due_at < now`, flag the counterparty |
| personal.* | include only if explicitly commitment'd |
