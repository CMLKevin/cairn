---
name: sync
description: Pull new information from the host agent's email/calendar/slack connectors into threads. Idempotent. Conservative about auto-creation.
version: 0.1.0
runtimes: [claude-code, cursor, openclaw, hermes, managed-agents]
tags: [integration, sync]
requires:
  tools: [thread.list, thread.create, ledger.append, person.upsert]
---

# sync — pull external state into threads

## When to invoke

- Scheduled (morning, end-of-day).
- On demand ("sync my calendar for the last 7 days").
- After a known gap (vacation, illness, multi-day focus block).

Cairn does not ship its own email client, calendar client, or Slack client. Sync is orchestrated against **the host agent's existing connectors**, whatever those are.

## What to do

### 1. Pick the source

One of: `calendar`, `email`, `slack`, `telegram`, `linear`, `github`, etc. The user tells you which. If ambiguous, ask.

### 2. Pull recent items

Use the host agent's connector. For each item, capture:

- unique id (message id, event id)
- timestamp
- participants (sender, recipients, attendees)
- subject / title
- body / description

### 3. Match to existing threads

For each item, score it against existing threads using:

- people match (`person.upsert` and compare ids)
- subject string overlap with thread title
- semantic recall: `recall.hybrid { q: <item subject + body snippet>, sourceTypes: ["thread"], limit: 3 }`

If the top hit has high confidence (e.g., shared subject stem + shared participants + recent activity), **append to that thread**.

### 4. Append to the ledger

For each matched item:

```
ledger.append {
  "threadId": "<matched id>",
  "at": "<item timestamp>",
  "kind": "message_in" | "message_out" | "event",
  "summary": "<one line, factual>",
  "detail": "<full item body>",
  "source": "<source name>",
  "peopleIds": [...],
  "metadata": {"external_id": "<message-id>"}
}
```

**Idempotence**: before appending, search the ledger for the same `metadata.external_id` on that thread. Skip if found. This is how you re-run sync without duplicating.

### 5. When to auto-create a new thread

Conservative defaults — **append over auto-create**. Auto-create only when all three hold:

1. No existing thread matches with decent confidence.
2. The item is clearly a bureaucratic or time-windowed document (denial letter, court notice, invoice with due date, meeting with external party).
3. The participants are not already scattered across 3+ existing threads (ambiguity signal).

For ambiguous items: append to a catch-all `inbox` thread (create if needed) and surface to the user for manual routing during the next triage.

### 6. Summarize

After the run:

```
N items pulled from <source>.
  M appended to existing threads.
  K auto-created new threads.
  L sent to inbox for your review.
```

If K > 0, list the auto-created threads by title + type + link.

## Hard rules

- **Never delete**. Sync only appends.
- **Never mark an external message as sent** unless the item itself says it was sent. Replies you know about only because they landed in the inbox are `message_in`, not `message_out`.
- **Never auto-resolve a commitment** based on an inferred reply. Mark as `observation` and let the user decide.
- **Honor source timestamps**. If an email was received yesterday and you're syncing today, use yesterday's timestamp for `at`.
- **Do not cross-post** sensitive thread contents across connectors. If the source is Slack, the ledger entry stays on the matched thread; do not mirror it back to an email thread just because the same person is in both.
- **Stop if the connector fails.** A partial sync is fine; a half-synced thread is not. Report what succeeded, fail loudly on the rest.

## Recommended scheduling

- Morning: `calendar` (7 days ahead, 1 day back)
- End of day: `email` (today, unread only)
- Weekly: `slack` DMs (7 days), relevant channels only
- On user request: `linear`, `github`, whatever the user has connected

Let the user set this; don't default to scraping everything. Minimum-surprise wins.
