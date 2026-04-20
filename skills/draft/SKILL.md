---
name: draft
description: Generate an outgoing artifact (email, appeal, message, memo, review) in the user's voice, grounded in the thread ledger. Never sends.
version: 0.1.0
runtimes: [claude-code, cursor, openclaw, hermes, managed-agents]
tags: [writing, artifact]
requires:
  tools: [thread.get, ledger.get, person.get, artifact.list, artifact.save]
---

# draft — outgoing artifact in the user's voice

## When to invoke

- User needs to write an email, letter, appeal, message, memo, or review and wants Cairn to do the first pass.
- User says "draft the appeal," "write the 1:1 notes to Sarah," "write my self-review," "help me tell X about Y."

## What to do

### 1. Locate the thread

The user should name the thread (or it's obvious from context). If not, call `recall.hybrid` and pick the top thread hit, then confirm with the user before proceeding.

### 2. Gather

```
thread.get { id }
ledger.get { threadId, limit: 20 }
artifact.list { threadId }
```

If recipient is known, `person.get { id: recipient }` — note `toneProfile`. If the user has sent N prior artifacts (see `artifact.list`), scan them for voice: sentence length, salutation style, warmth level. Match.

### 3. Choose kind and template

| user phrasing | kind | template directives |
|---|---|---|
| "draft the appeal" | `draft_appeal` | regulatory basis, clinical necessity, request for expedited review |
| "write the email" | `draft_email` | subject line, greeting, body, sign-off |
| "write the 1:1 notes" | `draft_brief` | four-section prep format |
| "write my self-review" | `draft_review` | STAR format, grounded in ledger |
| "write the resignation" | `draft_resignation` | short, factual, no over-sharing |
| "message Sarah" | `draft_message` | short-form, matches the user's messaging voice |

For `medical.prior-auth` and `medical.appeal`, include:

- reference to the original determination (date, ref#)
- grounds for appeal (medical necessity with citation to clinical evidence)
- request for expedited review when `urgency = high`
- signature line with credentials if applicable

For `legal.letter`:

- formal register
- quote precise clauses by section
- cite prior correspondence by date
- preserve all rights

### 4. Ground in the ledger

Every factual claim in the draft must correspond to a ledger entry. If you cannot find evidence, either omit the claim or insert `[needs citation from user]`. Do not invent.

### 5. Calibrate to tone profile

If `person.toneProfile` exists, honor it. Examples:

- `prefers: bullet points` → don't write prose paragraphs to this person
- `avoid: over-apology` → no "just wanted to…" openers
- `cadence: short` → aim for 3-sentence messages, not 3-paragraph ones
- `warmth: formal` → no "hey", use "Hi <name>," or "Dear <name>,"

### 6. Save the artifact

```
artifact.save {
  "threadId": "<id>",
  "kind": "<draft_*>",
  "title": "<thread title> — draft",
  "body": "<the draft>",
  "createdBy": "skill:draft"
}
```

Append a ledger entry `kind=observation summary="draft produced"` with `artifactId` set.

### 7. Return to the user

- The full draft body.
- The artifact id so they can revise in place.
- A one-line note on what to verify before sending (for medical/legal: citations; for sensitive interpersonal: tone check).
- Explicit reminder: **Cairn does not send. You do.**

## Hard rules

- Never invoke a network tool that sends the message. The user sends.
- Never forge attribution. Do not write "as we agreed" if no ledger entry shows agreement.
- Never use wellness-speak ("I'm reaching out because…", "I just wanted to check in to see if…").
- Never include a formal disclaimer the user didn't ask for (no "this is not legal advice" unless the thread is `legal.*` and the user is the counsel, not the client).
- For resignations or breakup-adjacent messages: add a note at the top of your reply to the user suggesting they sit on it for at least an hour before sending.
- If producing a v2 of an existing draft, set `parentArtifactId` to the previous artifact so version history is preserved.

## Voice calibration — cheat sheet

Given the three most recent sent artifacts from this user (via `artifact.list` filtered to `sentAt != null`), read for:

- average sentence length
- salutation: "Hi X," / "Hey X" / "Dear X," / none
- sign-off: "Thanks," / "Best," / "—N" / none
- use of em dashes vs. commas
- preference for "I" vs. "we"

Match the pattern. If the artifact list is empty, match the register of the counterparty's messages when available.
