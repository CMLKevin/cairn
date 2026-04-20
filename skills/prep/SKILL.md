---
name: prep
description: ≤250-word brief before a meeting, message, or negotiation. Four sections. Grounded in the ledger.
version: 0.1.0
runtimes: [claude-code, cursor, openclaw, hermes, managed-agents]
tags: [meeting, brief, prep]
requires:
  tools: [thread.get, person.get, ledger.get, recall.hybrid, artifact.list]
---

# prep — ≤250-word brief

## When to invoke

- User has a meeting, call, 1:1, or hard conversation in the next hour/day.
- User is about to write a message they're nervous about.
- User says "prep me for X," "what do I need to know about Y before Z."

## What to do

### 1. Identify the target

Targets can be:

- a thread id (most precise) — `thread.get`
- a person id or display name — `person.get`, then `thread.list` for their threads
- a meeting title — call `recall.hybrid` with the title, take the top-scoring thread hit

If none of those resolve, ask the user to disambiguate. Do not guess.

### 2. Gather context

Issue in parallel:

- `ledger.get { threadId, limit: 12 }`
- `artifact.list { threadId }` — find pending drafts
- `recall.hybrid { q: <target title + person names>, limit: 8 }` — surface semantically adjacent threads
- `person.get` for the primary counterpart — note tone profile if present

### 3. Write the brief

Exactly four sections. Each section ≤60 words.

```
## What's actually going on
One paragraph. Who, what, where we are in the process, what's at stake.
Grounded in the ledger. No editorializing.

## Where we left off
Last 3–5 ledger entries, summarized. Include who said what.

## Open threads that may surface
Bulleted list of pending commitments (both directions) and unsent drafts.
Include why each might come up in this conversation.

## Three things you might say
Three concrete, plain-language sentences the user could say. Not scripts.
Use the person's tone profile if present ("Sarah prefers bullet points" →
format the three things as bullet points, not prose).
```

### 4. Cite

End with cite lines pointing at the specific ledger entries / artifacts / threads you drew from. Format: `thread:<id>`, `artifact:<id>`, `ledger:<n>`. Agents must cite, not paraphrase from memory.

## Hard rules

- ≤250 words total. If you go over, cut the "three things" section to two.
- Do not invent quotes or attributions. If the ledger doesn't say someone said it, don't put it in their mouth.
- Do not suggest manipulative framings. "Try to make them feel guilty" is not an acceptable suggestion.
- If the person's tone profile says `avoid: over-apology`, do not include "just wanted to check in"-style openers in the three-things.
- For medical/legal contexts, flag explicitly if something in the brief is time-sensitive (appeal window, statute).

## Example shape (dexlansoprazole prior-auth, prep for a call with BCBS)

```
## What's actually going on
BCBS denied prior-auth for dexlansoprazole 60mg on 2026-04-11 citing
medical necessity. Peer-to-peer requested 2026-04-19. Appeal window
closes 2026-05-11 (T-20d). You have a draft appeal at artifact:a-3c4a2b.

## Where we left off
2026-04-08: Rx submitted by Sarah.
2026-04-10: denial — medical necessity.
2026-04-19: peer-to-peer requested via portal (no reply yet).

## Open threads that may surface
→ file level-1 appeal (due 2026-05-11, draft ready).
← clinical-necessity letter from Sarah (no movement in 7d — may ask today).

## Three things you might say
- "I'd like to understand the specific criteria that were not met."
- "Can we schedule a peer-to-peer this week? I have PCP availability Thursday."
- "If we're denied again, what level-2 documentation helps?"

cite: thread:medical.prior-auth.bcbs-2026-04, ledger:12, ledger:15, artifact:a-3c4a2b
```
