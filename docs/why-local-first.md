# Why local-first

Cairn holds the stuff a cloud product would most love to have and we most do not want to give it.

Your prior-auth denial. Your therapist's name. The draft email to HR you haven't sent. The lawsuit you're navigating. The custody schedule. These are the kinds of data that cloud productivity tools would either (a) mine for advertising, (b) have stolen in a breach, or (c) lose when the SaaS gets acquired and sunset.

So: SQLite on your machine. The vault is encrypted at rest, on disk. The default install makes zero outbound network calls. The one optional exception is embeddings — when you set `OPENAI_API_KEY`, Cairn will send chunks of your content to the embedding API for the purpose of search. This is logged in the ledger every time. If you'd rather not, leave the key unset; keyword search continues to work.

This is not philosophical purity. It is an engineering decision that follows from the shape of the data. When we decided what to build, the baseline question was: would this tool still make sense if the internet went down for a week? Yes. Good.

## Consequences

- You own your data. Literally; it's a file at `~/.cairn/cairn.db`.
- Backups are your job. We ship `cairn export --dir out/` which gives you a full markdown mirror.
- There is no shared-brain mode by default. Multi-user use is a stretch goal that would live behind an explicit Postgres engine and is not shipped in v0.1.0.
- Sync with external services is explicit and user-initiated, via the host agent's connectors. Cairn does not have OAuth tokens; the agent does.
- There is no telemetry. There will be no telemetry. This is not a toggle.

## What you give up

- No magic multi-device sync. If you want your Cairn on your laptop and your desktop, it's you and a sync tool — Syncthing, iCloud, a git repo, your call. (Roadmap: a first-class encrypted sync that never holds plaintext server-side.)
- Limited collaboration. A shared thread for two humans is not in v0.1.0.
- You are your own admin. If the vault key at `~/.cairn/keys/vault.key` is lost, the vault contents are gone. Back it up.

## What you keep

Sovereignty over the most intimate state layer in your life. That is worth the tradeoffs.
