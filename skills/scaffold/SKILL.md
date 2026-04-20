---
name: scaffold
description: Turn "I need to deal with X" into a thread with stakeholders, commitments, initial ledger, and a first-pass artifact if applicable.
version: 0.1.0
runtimes: [claude-code, cursor, openclaw, hermes, managed-agents]
tags: [setup, new-thread]
requires:
  tools: [thread.create, person.upsert, commitment.add, ledger.append, artifact.save]
---

# scaffold — new situation, full intake

## When to invoke

- User says "I got a denial letter for…", "my landlord sent…", "Sarah asked me to…", "I need to push back on…".
- Any new situation that is going to require multiple touches over days or weeks.
- **Do not** invoke for something that is done in one action (reply to an email, pay a bill with no appeal path). Use `ledger.append` against an existing thread instead.

## What to do

### 1. Infer thread type and subtype

Use this ontology. Prefer specificity. Do not invent new types — if nothing fits, use `other`.

| type | subtype examples |
|---|---|
| `medical` | `prior-auth`, `appeal`, `referral`, `billing`, `pharmacy`, `gender-affirming-care` |
| `work` | `1on1`, `performance-review`, `promotion`, `resignation`, `project`, `incident` |
| `legal` | `letter`, `contract`, `lease`, `transition`, `custody`, `immigration`, `benefit-appeal` |
| `financial` | `invoice`, `dispute`, `refund`, `tax`, `loan` |
| `personal` | `relationship`, `logistics`, `planning` |
| `creative` | `project`, `submission`, `review` |

### 2. Create the thread

```
thread.create {
  "type": "<type>",
  "subtype": "<subtype>",
  "title": "<user-facing title, specific>",
  "priority": 0-3,
  "currentState": "<one-paragraph summary of what they just told you>"
}
```

Use slugged ids like `medical.prior-auth.bcbs-dexlansoprazole-2026-04`. Include the year-month because these recur.

### 3. Upsert stakeholders

For every named party in the user's description — doctor, HR partner, landlord, insurance utilization-mgmt, counsel, counterparty — call `person.upsert`. If unnamed but role is clear (e.g., "the reviewer"), create a placeholder with a descriptive id like `bcbs-utilization-reviewer`. Set `relationship` (`provider`, `counsel`, `counterparty`, `manager`, etc.).

### 4. Add commitments

For each "I need to…" or "they need to…" in the description, call `commitment.add`. Direction matters:

- `outbound` — user owes someone
- `inbound` — someone owes the user

If a deadline was mentioned, include `dueAt`. If the user said "soon" or "this week," use a concrete date; confirm with them.

### 5. Append the origin to the ledger

```
ledger.append {
  "threadId": "<thread-id>",
  "kind": "event",
  "summary": "<what triggered this thread>",
  "detail": "<full quote of the trigger, if available>",
  "source": "manual",
  "peopleIds": [...]
}
```

### 6. Produce a first-pass artifact when appropriate

For these subtypes, draft immediately and save with `artifact.save`. Never send. Flag it as a draft for review.

| subtype | artifact kind | template directive |
|---|---|---|
| `medical.prior-auth` | `draft_appeal` | cite regulatory basis, clinical necessity, request expedited review |
| `medical.appeal` | `draft_appeal` | same as above, include level of appeal |
| `legal.letter` | `draft_letter` | formal register, quote precise clauses, cite prior correspondence |
| `work.performance-review` | `draft_review` | STAR format, grounded in concrete examples from ledger |
| `work.resignation` | `draft_resignation` | short, factual, no over-sharing |
| `work.1on1` | `draft_brief` | four-section prep (see prep skill) |

### 7. Report back

Brief. Include: thread id (so the user can reference it), commitment count, next-in-time deadline, whether a draft is pending review.

## Hard rules

- Do not fabricate deadlines. If unclear, either ask or leave `dueAt` null.
- Do not choose aggressive priorities without evidence. `priority: 0` is fine for most.
- Do not include personal opinions about the situation's difficulty or stakes.
- When drafting for medical or legal subtypes, add `(draft — verify citations before sending)` at the bottom of the artifact body.

## Example — real intake

User: "I got a denial letter from BCBS for my dexlansoprazole prior-auth. My PCP is Sarah Okafor. Appeal window is 30 days from 2026-04-11."

Calls:

1. `thread.create` with type=medical, subtype=prior-auth, title="BCBS prior-auth for dexlansoprazole 60mg", priority=2, currentState describing what happened.
2. `person.upsert` for Sarah Okafor (relationship=provider) and `bcbs-utilization-mgmt` (relationship=counterparty).
3. `commitment.add` outbound: "file level-1 appeal" due 2026-05-11.
4. `commitment.add` inbound: "clinical necessity letter from PCP" (no hard due, flag if no movement 7d).
5. `ledger.append` kind=event summary="Denial letter received for dexlansoprazole 60mg" source=manual.
6. `artifact.save` kind=draft_appeal, body per template.
7. Report: thread id, 2 commitments, next deadline 2026-05-11, 1 draft pending review.
