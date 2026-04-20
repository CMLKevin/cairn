// Cairn engine — shared types. The engine interface in engine.ts references these.

export type ThreadType =
  | "medical"
  | "work"
  | "legal"
  | "financial"
  | "personal"
  | "creative"
  | "other";

export type ThreadState = "open" | "blocked" | "done" | "archived";

export type CommitmentDirection = "outbound" | "inbound";
export type CommitmentStatus = "pending" | "resolved" | "dropped" | "overdue";

export type LedgerKind =
  | "event"
  | "decision"
  | "message_in"
  | "message_out"
  | "milestone"
  | "observation"
  | "flag";

export interface Thread {
  id: string;
  type: ThreadType;
  subtype?: string | null;
  title: string;
  state: ThreadState;
  currentState?: string | null;
  priority: number;
  openedAt: string;
  closedAt?: string | null;
  updatedAt: string;
  frontmatter?: Record<string, unknown> | null;
}

export interface NewThread {
  id?: string;
  type: ThreadType;
  subtype?: string;
  title: string;
  state?: ThreadState;
  currentState?: string;
  priority?: number;
  frontmatter?: Record<string, unknown>;
}

export interface ThreadFilter {
  state?: ThreadState | ThreadState[];
  type?: ThreadType;
  subtype?: string;
  priorityMin?: number;
  updatedSince?: string;
  limit?: number;
}

export interface Person {
  id: string;
  displayName: string;
  relationship?: string | null;
  role?: string | null;
  toneProfile?: Record<string, unknown> | null;
  contactChannels?: Record<string, unknown> | null;
  lastInteractionAt?: string | null;
  notes?: string | null;
  frontmatter?: Record<string, unknown> | null;
}

export interface NewPerson {
  id?: string;
  displayName: string;
  relationship?: string;
  role?: string;
  toneProfile?: Record<string, unknown>;
  contactChannels?: Record<string, unknown>;
  notes?: string;
  frontmatter?: Record<string, unknown>;
}

export interface PersonFilter {
  relationship?: string;
  q?: string;
  limit?: number;
}

export interface Commitment {
  id: string;
  threadId: string;
  direction: CommitmentDirection;
  counterpartyId?: string | null;
  description: string;
  dueAt?: string | null;
  status: CommitmentStatus;
  createdAt: string;
  resolvedAt?: string | null;
  resolutionNote?: string | null;
}

export interface NewCommitment {
  id?: string;
  threadId: string;
  direction: CommitmentDirection;
  counterpartyId?: string;
  description: string;
  dueAt?: string;
  status?: CommitmentStatus;
}

export interface CommitmentFilter {
  threadId?: string;
  direction?: CommitmentDirection;
  status?: CommitmentStatus;
  overdueOnly?: boolean;
  dueBefore?: string;
  limit?: number;
}

export interface LedgerEntry {
  id: number;
  threadId: string;
  at: string;
  kind: LedgerKind;
  summary: string;
  detail?: string | null;
  source?: string | null;
  peopleIds: string[];
  artifactId?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface NewLedgerEntry {
  threadId: string;
  at?: string;
  kind: LedgerKind;
  summary: string;
  detail?: string;
  source?: string;
  peopleIds?: string[];
  artifactId?: string;
  metadata?: Record<string, unknown>;
}

export interface Artifact {
  id: string;
  threadId?: string | null;
  kind: string;
  title: string;
  body: string;
  createdAt: string;
  createdBy?: string | null;
  sentAt?: string | null;
  version: number;
  parentArtifactId?: string | null;
}

export interface NewArtifact {
  id?: string;
  threadId?: string;
  kind: string;
  title: string;
  body: string;
  createdBy?: string;
  parentArtifactId?: string;
}

export interface VaultItem {
  id: string;
  threadId?: string | null;
  originalFilename: string;
  mimeType?: string | null;
  sha256: string;
  bytes: number;
  encryptedPath: string;
  createdAt: string;
  notes?: string | null;
}

export interface NewVaultItem {
  id?: string;
  threadId?: string;
  originalFilename: string;
  mimeType?: string;
  notes?: string;
}

export interface SearchHit {
  sourceType: "thread" | "person" | "artifact" | "ledger";
  sourceId: string;
  title: string;
  snippet: string;
  score: number;
  breakdown?: { keyword?: number; vector?: number };
}

export interface SearchOpts {
  limit?: number;
  sourceTypes?: Array<"thread" | "person" | "artifact" | "ledger">;
  threadId?: string;
}

export interface Signal {
  id: number;
  at: string;
  kind: string;
  payload?: Record<string, unknown> | null;
  consumed: boolean;
}

export interface NewSignal {
  kind: string;
  payload?: Record<string, unknown>;
}

export interface Stats {
  threads: { total: number; open: number; done: number; archived: number };
  commitments: { pending: number; overdue: number; resolved: number };
  people: number;
  artifacts: number;
  vaultItems: number;
  ledgerEntries: number;
  dbSizeBytes: number;
}

export interface Health {
  ok: boolean;
  schemaVersion: string;
  ftsEnabled: boolean;
  vectorEnabled: boolean;
  vaultWritable: boolean;
  issues: string[];
}

export interface EngineConfig {
  dbPath: string;
  vaultDir: string;
  keysDir: string;
  embedder?: {
    provider: "openai" | "anthropic" | "none";
    apiKey?: string;
    model?: string;
    dim?: number;
  };
  encryptedDb?: boolean;
  passphrase?: string;
}
