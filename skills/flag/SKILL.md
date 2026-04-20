---
name: flag
description: Annotate outgoing messages (before-send) and incoming messages (on-receive) against user-defined patterns. Never rewrites unless asked.
version: 0.1.0
runtimes: [claude-code, cursor, openclaw, hermes, managed-agents]
tags: [review, patterns]
requires:
  tools: [artifact.get, artifact.save, ledger.append]
---

# flag — annotate without rewriting

## When to invoke

- Before the user sends any outgoing artifact (draft email, message, letter).
- When the user says "is this okay?", "does this sound weird?", "am I doing the thing again?"
- When an incoming message is flagged as confusing or loaded — help the user parse it.

## What to do

### 1. Load the pattern list

Patterns live in `~/.cairn/flag-patterns.yaml`. If the file does not exist, use the defaults below. If the file exists, honor it — user-defined rules override defaults.

**Default outgoing patterns:**

- `over-apology` — "just", "sorry to bother", "no worries if not" as a header for a real ask
- `defensive-framing` — leading with "I know this isn't what you wanted, but…"
- `missing-warmth-to-reports` — messages to people tagged `relationship=report` that open with a directive and no context
- `abrupt-external` — external-facing messages with no greeting (opens mid-thought)
- `softened-ask` — an ask so indirect the reader would miss it
- `blame-telegraphing` — blaming a process / platform / calendar instead of stating a need

**Default incoming patterns:**

- `ambiguity` — "let me know if it works" without a concrete proposal
- `delayed-ask` — real ask buried in paragraph 3
- `scope-creep` — new work framed as clarification

### 2. Scan

For outgoing: fetch the artifact (`artifact.get`), run the patterns over the body. For incoming: the user pastes the message in; scan the string directly.

### 3. Annotate

Return structured annotations. Do not rewrite.

```
line 3: "Just wanted to check in on the Q2 review"
  pattern: over-apology
  suggestion: "Checking in on the Q2 review."
  why: "Opening with 'just' softens the ask enough that busy readers deprioritize it."

line 9: "No worries if this is a bad time"
  pattern: over-apology
  suggestion: delete this line
  why: "You've already done the politeness work upthread."
```

### 4. Do not rewrite unconditionally

If the user says `/flag fix` or explicitly says "rewrite it," produce a revised draft as a new artifact (`artifact.save` with `parentArtifactId` pointing at the original). Otherwise: annotations only. The user keeps agency.

### 5. Append to ledger

After scanning an outgoing draft:

```
ledger.append {
  "threadId": "<thread>",
  "kind": "flag",
  "summary": "<N> flag(s) on artifact <id>",
  "artifactId": "<id>",
  "metadata": {"patterns": ["over-apology", ...]}
}
```

This is the evidence trail. If the user sends anyway, the record shows the flag was surfaced and they chose to proceed.

## Hard rules

- Never scold. "You did X again" is forbidden phrasing.
- Never count flags over time and surface a trend ("you've used 'just' 17 times this week"). That is the gamification this project exists to refuse.
- If the user's `flag-patterns.yaml` defines `avoid_patterns: [...]` for patterns to not flag in certain contexts (e.g., medical appeals allow formal softeners), honor it.
- If no patterns fire, say `Nothing stood out.` Do not invent a flag to justify the call.
- For incoming messages: annotate what it seems to be asking, where the user's read might be wrong, and where the user is probably right to be suspicious. Short. Cited to specific lines.

## Example flag-patterns.yaml

```yaml
outgoing:
  - name: over-apology
    match: ["just wanted", "sorry to bother", "apologies if"]
    suggestion: remove softener
  - name: missing-warmth-to-reports
    context: recipient.relationship == "report"
    match: leading-imperative
    suggestion: add one sentence of warmth before the directive

incoming:
  - name: scope-creep
    match: "quick thing" OR "one small add"
    suggestion: treat as new work; ask for a ticket
```
