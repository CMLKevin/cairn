// Input validation. Every MCP/CLI call passes through here before the engine.
// We do NOT interpolate strings into SQL or shell. This is defense-in-depth
// plus a clear place to reject obviously malformed input with useful errors.

const SLUG_RE = /^[a-z0-9](?:[a-z0-9._-]{0,127})$/;
const RESERVED_SLUGS = new Set(["new", "all", "none", "null", "undefined"]);

export function validateSlug(s: string, label = "id"): string {
  if (typeof s !== "string") throw new ValidationError(`${label} must be a string`);
  if (!SLUG_RE.test(s)) {
    throw new ValidationError(
      `${label} must be lowercase alphanumerics with '.', '-', '_' separators, max 128 chars (got ${JSON.stringify(s).slice(0, 80)})`,
    );
  }
  if (RESERVED_SLUGS.has(s)) {
    throw new ValidationError(`${label} uses a reserved word: ${s}`);
  }
  return s;
}

export function slugify(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^[-._]+|[-._]+$/g, "")
    .slice(0, 120) || `t-${Date.now().toString(36)}`;
}

export function requireNonEmpty(s: unknown, label: string): string {
  if (typeof s !== "string" || s.trim().length === 0) {
    throw new ValidationError(`${label} is required and must be non-empty`);
  }
  if (s.length > 100_000) {
    throw new ValidationError(`${label} exceeds 100k chars — chunk before storing`);
  }
  return s;
}

export function validateIsoDate(s: string | undefined, label: string): string | undefined {
  if (s === undefined) return undefined;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) throw new ValidationError(`${label} is not a valid ISO date: ${s}`);
  return d.toISOString();
}

const ALLOWED_THREAD_TYPES = new Set([
  "medical",
  "work",
  "legal",
  "financial",
  "personal",
  "creative",
  "other",
]);
export function validateThreadType(s: string): string {
  if (!ALLOWED_THREAD_TYPES.has(s)) {
    throw new ValidationError(
      `thread type must be one of ${[...ALLOWED_THREAD_TYPES].join(", ")} (got ${s})`,
    );
  }
  return s;
}

const ALLOWED_THREAD_STATES = new Set(["open", "blocked", "done", "archived"]);
export function validateThreadState(s: string): string {
  if (!ALLOWED_THREAD_STATES.has(s)) {
    throw new ValidationError(`thread state must be one of ${[...ALLOWED_THREAD_STATES].join(", ")}`);
  }
  return s;
}

export function validateJsonSafe(v: unknown, label: string): string | null {
  if (v === undefined || v === null) return null;
  try {
    return JSON.stringify(v);
  } catch {
    throw new ValidationError(`${label} is not JSON-serializable`);
  }
}

// Refuse world-writable database paths. STDIO threat model: if the DB directory
// is 0777 we are one symlink-race away from a bad day.
export async function refuseWorldWritable(path: string): Promise<void> {
  try {
    const { statSync } = await import("node:fs");
    const st = statSync(path);
    // mode & 0o002 === world-writable
    if ((st.mode & 0o002) !== 0) {
      throw new ValidationError(
        `refusing to open ${path}: world-writable (mode=${(st.mode & 0o777).toString(8)}). chmod 700 the parent directory and try again.`,
      );
    }
  } catch (e) {
    // If the path doesn't exist yet, that's fine — caller will create it.
    if (e instanceof ValidationError) throw e;
  }
}

export class ValidationError extends Error {
  constructor(msg: string) {
    super(msg);
    this.name = "ValidationError";
  }
}
