---
name: recall
description: Hybrid search across threads, people, ledger, artifacts — answers "what did I say to X" and "did I ever write about Y". Cites sources.
version: 0.1.0
runtimes: [claude-code, cursor, openclaw, hermes, managed-agents]
tags: [search, recall]
requires:
  tools: [recall.hybrid, recall.keyword, thread.get, ledger.get, artifact.get]
---

# recall — cited retrieval

## When to invoke

- User asks "what did I tell Sarah about…", "when did we decide…", "did I write anything about…"
- Any time the user is trying to remember, reconstruct, or double-check past state.

## What to do

### 1. Expand the query

If the user's query is short ("Sarah promo timeline"), expand to a richer form for vector search ("conversation with Sarah Okafor about promotion timeline"). Keep the original short form for the keyword pass — both end up fused.

### 2. Search

```
recall.hybrid { q: "<expanded>", limit: 10 }
```

If the query is clearly a literal string (an error message, a person's name), fall back to `recall.keyword` — keyword alone is better for exact matches.

### 3. Cite, always

Every claim in your response gets a citation. Format:

- `thread:<id>` for a thread
- `ledger:<n>` for a specific ledger entry
- `artifact:<id>` for an artifact
- `person:<id>` for a person record

If you can't find evidence, say: **"I don't have that."** Do not synthesize from general knowledge. Do not extrapolate.

### 4. Present

Top 3–5 hits. For each:

- source type + id (clickable if the runtime supports it)
- title or headline
- 1–2 sentence snippet that justifies the hit
- date (from `updatedAt` or ledger `at`)

If the user asked a yes/no question ("did I agree to the extension?"), answer first, then cite. If the answer is "unclear from the record," say so — that is useful information.

### 5. Offer to go deeper

End with: `Open thread:<id>?` or `Read ledger:<n>?` — one suggestion, not five.

## Hard rules

- Never say "yes, you did" without a citation. Either the ledger has it or it doesn't.
- Never combine two ledger entries into a single claim ("you told Sarah X and agreed to Y") unless a single entry actually contains both.
- If the user asks about a sensitive past exchange (a firing conversation, a medical diagnosis), surface the citation without quoting verbatim in the summary; let the user open the artifact themselves.
- Do not search the web as a fallback. Cairn is local-first; outside sources are outside scope for this skill.
