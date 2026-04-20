# Threat model

This document extends `SECURITY.md` with more operational detail. If you are evaluating Cairn for sensitive data (medical, legal, or otherwise), read both.

## Assumptions

- The user controls the host machine running Cairn.
- The user trusts the agent runtime launching the MCP server (Claude Code, Cursor, OpenClaw, Hermes, Managed Agents).
- The user is responsible for the secrecy of `~/.cairn/keys/vault.key` and the integrity of `~/.cairn/cairn.db`.

## Scope

### In scope

1. **Accidental leakage of vault contents.** The vault is AES-256-GCM encrypted. A backup blob, a mis-shared disk image, or a cloud sync service that happens to pick up `~/.cairn/vault/` does not reveal plaintext without the key.
2. **Command/SQL injection via MCP tool input.** Every tool input passes through `src/engine/validate.ts`. We never interpolate untrusted strings into SQL or shell. All dynamic SQL is parameterized.
3. **World-writable install paths.** `cairn serve` and the engine refuse to open a database whose parent directory is world-writable, to prevent symlink races.
4. **Supply-chain tampering.** Official releases are Sigstore-signed via GitHub Actions keyless OIDC. Shipped skills have matching `.sig` files verified at install time (unless `--unsigned` is passed, which emits a loud warning).

### Out of scope

1. **Hostile agent runtime.** MCP over STDIO is inherently permissive: any parent process that can spawn `cairn serve` can call any of its tools. This is how the transport works. The OX Security disclosures in April 2026 (200,000+ affected MCP instances) underscore why this matters. Use agent runtimes you trust. If in doubt, run Cairn offline-only and invoke the CLI directly.
2. **Attacker with local root.** Root can read the key file. We do not defend against this.
3. **Malicious skill file from an untrusted source.** We sandbox nothing in a skill. If you install a skill from someone you don't trust, you are accepting their instructions to your agent.
4. **Network-layer attacks.** Cairn does not bind a network socket in default operation.
5. **At-rest encryption of the SQLite database.** Opt-in via `cairn init --encrypted-db` which wraps SQLite with SQLCipher behind a passphrase. Default is unencrypted DB because most users' threat model is "laptop stolen → disk is FileVault-encrypted by the OS," not "attacker has filesystem read but not the OS keychain."

## Data classification (our view)

| class | where it lives | risk level |
|---|---|---|
| structured metadata (thread ids, counts, timestamps) | SQLite DB | low (device-local) |
| ledger entries, drafts, notes | SQLite DB | medium (sensitive, device-local) |
| uploaded files (PDFs, scans) | Vault (encrypted) | high (protected even at-rest on the DB is readable) |
| embeddings | SQLite DB (if configured) | low — embeddings leak less than plaintext; still treated as sensitive |
| embedding query payloads sent to API | over TLS to OpenAI (when configured) | depends on your provider contract |

If the embedding-API privacy properties are unacceptable to you, leave the API key unset and keyword search handles everything.

## What happens if

- **Laptop stolen, no FileVault.** Vault files are safe (AES-GCM). SQLite DB is readable. Treat as a breach; rotate any secrets that appeared in drafts.
- **Laptop stolen, FileVault on.** Attacker has your ciphertext. Adversary without your Apple ID / passphrase does not get further.
- **Vault key leaked.** Game over for the vault. Rotate by creating a new key and re-encrypting items one at a time with `cairn vault rewrap` (shipping in a subsequent release; manual today).
- **Embedding API key leaked.** Revoke at the provider. Cairn does not cache the key beyond `process.env`.
- **You delete `~/.cairn/cairn.db` by accident.** Restore from backup. We do not ship cloud backup. `cairn export` is your friend.

## Responsible disclosure

Use the channel in `SECURITY.md`. Please do not file public issues for vulnerabilities. We acknowledge within 72 hours.
