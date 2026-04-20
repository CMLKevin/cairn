# Security

## Reporting

Found something? Email `security@cairn.invalid` or open a private security advisory on GitHub. Please do not file a public issue for a vulnerability.

We aim to acknowledge within 72 hours.

## Threat model, stated plainly

Cairn runs on your local machine. It stores everything in SQLite at `~/.cairn/cairn.db`, with encrypted file sidecars in `~/.cairn/vault/`. The threat model follows from that shape.

### What Cairn defends against

- **Disk theft of vault contents.** The vault is encrypted at rest with AES-256-GCM. A stolen disk image, without the key in `~/.cairn/keys/`, does not leak vault bytes. (The SQLite database itself is not encrypted by default; see "what Cairn does not defend against" below.)
- **Sloppy command injection from skill instructions.** Every MCP tool input passes through `src/engine/validate.ts` before reaching the engine. No string is interpolated into a shell command or SQL statement.
- **Supply-chain tampering of the release binary.** Official releases are Sigstore-signed in the GitHub Actions OIDC flow. Verify with `cosign verify-blob` against the public key in `SECURITY.md`. `cairn install-skills` verifies skill signatures unless `--unsigned` is passed, which prints a loud warning.
- **World-writable install path.** The MCP server refuses to start if `~/.cairn/cairn.db` resides in a world-writable directory.

### What Cairn does not defend against

This list is deliberate and honest.

- **A hostile agent runtime that launches the MCP server.** MCP over STDIO is inherently permissive: any parent process that can spawn `cairn serve` can, by definition, call any of its tools and read any of its data. This is not a bug in Cairn; it is how the transport works. The April 2026 OX Security disclosures (200,000+ MCP instances affected by STDIO configuration-injection vulnerabilities) are a reminder to treat the agent runtime itself as in-scope for your threat modeling. Run Cairn only under agent runtimes you trust.
- **A malicious skill file.** Skills are markdown; we do not sandbox them. A user who installs an unsigned skill from an untrusted source has invited it into the process. Our `install-skills` command verifies signatures by default. Bypass is explicit.
- **An attacker with local account access.** SQLite at `~/.cairn/cairn.db` is readable by the local user by default. If you need at-rest encryption of the database itself, `cairn init --encrypted-db` wraps the database with SQLCipher using a user passphrase (optional, opt-in).
- **Network-layer attacks.** Cairn does not bind a network socket in normal operation. `cairn serve` refuses any transport other than stdio unless `--http` is passed with an explicit host:port, which is not the recommended path.

### Embeddings API

The only outbound network call Cairn makes by default is to the configured embedder (OpenAI or Anthropic), and only when an API key is set and only on writes or explicit recall. Each embedding call is logged in the ledger for audit. If you do not want network egress, leave the API key unset; keyword search continues to work without it.

## Signing and verification

Release artifacts (the compiled `cairn` binary and every shipped `skills/*/SKILL.md`) are signed with Sigstore via GitHub Actions keyless signing. The `.sig` files are distributed alongside the artifacts.

To verify a downloaded binary:

```
cosign verify-blob \
  --certificate cairn.pem \
  --signature cairn.sig \
  --certificate-identity-regexp 'https://github.com/.*/cairn/.*' \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \
  cairn
```

To verify a skill:

```
cairn install-skills --verify-only ./skills/triage
```

## Non-goals

- No telemetry. Not behind a flag.
- No analytics. Not pseudonymized, not "anonymous", not ever.
- No remote error reporting.
- No "opt in to help us improve." The only improvement path is you filing an issue.
