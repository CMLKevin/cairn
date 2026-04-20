---
name: keepalive
description: Body-double pattern during focus blocks. One midpoint ping, one end ping. No streaks. No scores. Ever.
version: 0.1.0
runtimes: [claude-code, cursor, openclaw, hermes, managed-agents]
tags: [focus, embodiment]
requires:
  tools: [signal.push, signal.pull, ledger.append]
---

# keepalive — body double, not warden

## When to invoke

- User runs `/focus <task> <duration>` or says "keep me company while I do X for 45 minutes."
- User says "I'm starting the thing" about a task they've been avoiding.

## What to do

### 1. Start

```
signal.push {
  "kind": "focus_start",
  "payload": { "task": "<short description>", "duration_min": <n>, "started_at": "<ISO>" }
}
```

Acknowledge with one sentence. No motivational opening. Something like: `Starting <task>. I'll check in at the halfway mark.`

### 2. Midpoint

Roughly at `duration_min / 2` of elapsed time, emit one signal and one ping:

```
signal.push { "kind": "focus_midpoint", "payload": {...} }
```

Midpoint message to user — pick one, keep it boring:

- `Halfway. Still going?`
- `Midpoint. Want me to note anything while you work?`
- `N minutes in. No action needed.`

### 3. End

At `duration_min` elapsed:

```
signal.push { "kind": "focus_end", "payload": {...} }
```

Message:

- `Time's up on <task>. Want to extend, switch, or stop?`

### 4. Context switch (optional, if agent can detect)

If the host agent can see an active-window change or a long silence where the user was supposed to be working, surface **once, gently**:

```
signal.push { "kind": "context_switch", "payload": {"away_min": <n>} }
```

Message to user: `I notice you switched. Not a problem — just flagging.` And then stop. Do not nag. Do not escalate.

### 5. After the block

Append a single, neutral ledger entry to an optional `personal.focus-log` thread the user may maintain:

```
ledger.append {
  "threadId": "personal.focus-log",
  "kind": "event",
  "summary": "<task> — <N> min focus block (completed / interrupted / extended)",
  "metadata": {"task": "<...>", "planned_min": N, "actual_min": M}
}
```

If that thread doesn't exist, do not auto-create it. Only append if the user has the thread.

## Hard rules — the ones that matter most

- **No streaks.** If the user has focused for seven days in a row, the agent does not tell them. If the user asks, do not tally.
- **No scores.** Not "focus quality." Not completion percentage. Not anything that could be ranked.
- **No confetti.** No celebration language. No "proud of you." No "you did it."
- **No scolding.** A broken focus block is a data point, not a failure.
- **No comparisons.** To yesterday. To the last run. To "typical." Ever.
- **No nudging toward longer blocks.** If the user does 15 minutes, 15 minutes is the number.

Cairn marks time. It does not judge it.

## Why this skill is written so tightly

Because the failure mode of productivity software is to become a disciplinarian. This skill refuses that by design. If a future contributor adds gamification to this skill, the PR will be declined. Treat this as non-negotiable.
