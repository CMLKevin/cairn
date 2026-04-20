// The Engine interface. SqliteEngine implements it. Tests program against this.

import type {
  Artifact,
  Commitment,
  CommitmentFilter,
  EngineConfig,
  Health,
  LedgerEntry,
  NewArtifact,
  NewCommitment,
  NewLedgerEntry,
  NewPerson,
  NewSignal,
  NewThread,
  NewVaultItem,
  Person,
  PersonFilter,
  SearchHit,
  SearchOpts,
  Signal,
  Stats,
  Thread,
  ThreadFilter,
  VaultItem,
} from "./types.ts";

export interface Engine {
  connect(config: EngineConfig): Promise<void>;
  close(): Promise<void>;
  initSchema(): Promise<void>;

  // threads
  createThread(input: NewThread): Promise<Thread>;
  getThread(id: string): Promise<Thread | null>;
  updateThread(id: string, patch: Partial<NewThread> & { state?: Thread["state"] }): Promise<Thread>;
  closeThread(id: string, note?: string): Promise<void>;
  listThreads(filter?: ThreadFilter): Promise<Thread[]>;

  // people
  upsertPerson(p: NewPerson): Promise<Person>;
  getPerson(id: string): Promise<Person | null>;
  listPeople(filter?: PersonFilter): Promise<Person[]>;

  // commitments
  addCommitment(c: NewCommitment): Promise<Commitment>;
  resolveCommitment(id: string, note?: string): Promise<void>;
  pendingCommitments(filter?: CommitmentFilter): Promise<Commitment[]>;

  // ledger
  appendLedger(e: NewLedgerEntry): Promise<LedgerEntry>;
  getLedger(threadId: string, limit?: number): Promise<LedgerEntry[]>;

  // artifacts
  saveArtifact(a: NewArtifact): Promise<Artifact>;
  getArtifact(id: string): Promise<Artifact | null>;
  listArtifacts(threadId?: string): Promise<Artifact[]>;

  // vault
  vaultWrite(item: NewVaultItem, bytes: Uint8Array): Promise<VaultItem>;
  vaultRead(id: string): Promise<Uint8Array>;
  vaultList(threadId?: string): Promise<VaultItem[]>;

  // recall
  searchKeyword(q: string, opts?: SearchOpts): Promise<SearchHit[]>;
  searchVector(q: string, opts?: SearchOpts): Promise<SearchHit[]>;
  searchHybrid(q: string, opts?: SearchOpts): Promise<SearchHit[]>;

  // signals
  pushSignal(s: NewSignal): Promise<Signal>;
  pullSignals(kinds?: string[], since?: Date): Promise<Signal[]>;

  // admin
  stats(): Promise<Stats>;
  health(): Promise<Health>;
}
