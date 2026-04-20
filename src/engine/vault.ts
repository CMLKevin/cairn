// Encrypted vault for sensitive files (denial PDFs, scans, etc.)
// AES-256-GCM. Key at ~/.cairn/keys/vault.key (mode 0600).
// File format: [12-byte IV][16-byte tag][ciphertext].
// SHA-256 of plaintext is stored in the DB for integrity checks.

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, chmodSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";

const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEY_BYTES = 32;

export class Vault {
  private key: Buffer;

  constructor(private dir: string, keysDir: string) {
    mkdirSync(dir, { recursive: true });
    mkdirSync(keysDir, { recursive: true });
    chmodSyncIfPossible(keysDir, 0o700);
    const keyPath = join(keysDir, "vault.key");
    if (!existsSync(keyPath)) {
      const k = randomBytes(KEY_BYTES);
      writeFileSync(keyPath, k, { mode: 0o600 });
    }
    chmodSyncIfPossible(keyPath, 0o600);
    this.key = readFileSync(keyPath);
    if (this.key.length !== KEY_BYTES) {
      throw new Error(`vault key at ${keyPath} has wrong length: ${this.key.length}`);
    }
  }

  write(id: string, plaintext: Uint8Array): { encryptedPath: string; sha256: string; bytes: number } {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const ct = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const tag = cipher.getAuthTag();
    const out = Buffer.concat([iv, tag, ct]);
    const encryptedPath = join(this.dir, `${id}.enc`);
    writeFileSync(encryptedPath, out, { mode: 0o600 });
    const sha = createHash("sha256").update(plaintext).digest("hex");
    return { encryptedPath, sha256: sha, bytes: plaintext.byteLength };
  }

  read(encryptedPath: string): Uint8Array {
    const raw = readFileSync(encryptedPath);
    if (raw.length < IV_BYTES + TAG_BYTES) {
      throw new Error(`vault file too short: ${encryptedPath}`);
    }
    const iv = raw.subarray(0, IV_BYTES);
    const tag = raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES);
    const ct = raw.subarray(IV_BYTES + TAG_BYTES);
    const decipher = createDecipheriv("aes-256-gcm", this.key, iv);
    decipher.setAuthTag(tag);
    const pt = Buffer.concat([decipher.update(ct), decipher.final()]);
    return new Uint8Array(pt.buffer, pt.byteOffset, pt.byteLength);
  }

  isWritable(): boolean {
    try {
      const probe = join(this.dir, ".probe");
      writeFileSync(probe, "");
      statSync(probe);
      return true;
    } catch {
      return false;
    }
  }
}

function chmodSyncIfPossible(p: string, mode: number) {
  try {
    chmodSync(p, mode);
  } catch {
    // On Windows / some filesystems this is a no-op.
  }
}
