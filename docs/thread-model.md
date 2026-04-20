# Thread model

A thread is the unit of operational state. Everything else in Cairn — people, commitments, ledger entries, artifacts, vault items — attaches to a thread or can be scoped to one.

## Why thread-as-unit

We tried task lists. We tried PKM graphs. We tried project boards. Each of them falls apart on the actual shape of adult life. A "prior authorization denial you have to appeal" is not a task (it has multiple steps over weeks), not a project (it ends when it ends), and not a note (it has a clock on it). It is a situation. It has a start, a state, stakeholders, a paper trail, and a close. That is a thread.

A thread is allowed to be small or large. A thread for "getting my lease renewed" is a thread. A thread for "my Q2 performance review" is a thread. A thread for "medical.gender-affirming-care.insurance-appeal-2026" is a thread. They coexist. None is more real than the others.

## Fields

| field | meaning |
|---|---|
| `id` | slug primary key, e.g. `medical.prior-auth.bcbs-2026-04-dexlansoprazole` |
| `type` | coarse bucket: medical, work, legal, financial, personal, creative, other |
| `subtype` | fine-grain: `prior-auth`, `appeal`, `1on1`, `letter`, etc. |
| `title` | human-readable title. You read this in triage. |
| `state` | `open`, `blocked`, `done`, `archived` |
| `current_state` | compiled markdown understanding of "where we are" |
| `priority` | 0–3. Optional; defaults to 0. |
| `opened_at`, `updated_at`, `closed_at` | timestamps |
| `frontmatter_json` | arbitrary structured metadata |

## Attachments

- **People** — anyone who matters to this situation. A thread can have many; a person can appear on many threads.
- **Commitments** — promises. Each has a direction (`outbound` = you owe them, `inbound` = they owe you), a due date (or none), and a status.
- **Ledger entries** — append-only events. `event`, `decision`, `message_in`, `message_out`, `milestone`, `observation`, `flag`. Never edited. This is the evidence trail.
- **Artifacts** — drafts and produced material. Letters, appeals, briefs, reviews. Each has a version; revisions chain via `parent_artifact_id`.
- **Vault items** — files (encrypted at rest). Denial PDFs, scans, forms.

## Lifecycle

```
              created
                │
                ▼
             open ───▶ blocked (waiting on someone)
                │           │
                │           ▼
                │        unblocked → open
                ▼
             done ─── closed_at set, but thread is never deleted
                │
                ▼
           archived (user-initiated; hidden from default lists)
```

Closing a thread appends a `milestone` ledger entry with the optional note. We never delete.

## Slug convention

`<type>.<subtype>.<short-subject>-<date?>`

Examples:

- `medical.prior-auth.bcbs-dexlansoprazole-2026-04`
- `work.1on1.sarah-okafor-weekly`
- `legal.lease.renewal-2026`
- `financial.dispute.mcu-charge-2026-03-14`

The date is recommended for anything recurring so you can keep historical threads around without collision.

## Worked example

```yaml
id: medical.prior-auth.bcbs-2026-04
title: BCBS prior-auth for dexlansoprazole 60mg
type: medical
subtype: prior-auth
state: open
priority: 2
opened_at: 2026-04-08T14:12:00Z
stakeholders:
  - sarah-okafor-md   (relationship: provider)
  - bcbs-utilization  (relationship: counterparty)
commitments:
  - outbound: file level-1 appeal | due 2026-05-11
  - inbound:  clinical notes from Sarah
ledger:
  - 2026-04-08  event       Rx submitted
  - 2026-04-10  event       denial received
  - 2026-04-11  decision    appeal intent noted
  - 2026-04-19  observation peer-to-peer requested via portal
artifacts:
  - a-3c4a2b  draft_appeal v1   "BCBS appeal draft v1"
vault:
  - v-6f1e77  denial-letter.pdf (encrypted)
```

The thread is sufficient context for any agent prep. No external knowledge base needed.
