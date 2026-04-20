#!/usr/bin/env bun
// Validate every skills/*/SKILL.md against the required frontmatter shape.
// Run: bun run scripts/validate-skill.ts [dir]
// Exit code: 0 if all valid, 1 if any invalid.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import matter from "gray-matter";

const REQUIRED = ["name", "description", "version", "runtimes"];
const ALLOWED_RUNTIMES = new Set([
  "claude-code",
  "cursor",
  "openclaw",
  "hermes",
  "managed-agents",
]);

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...walk(p));
    else if (entry === "SKILL.md") out.push(p);
  }
  return out;
}

const root = process.argv[2] ?? "skills";
const files = walk(root);
let fail = 0;
if (files.length === 0) {
  console.error(`no SKILL.md files found under ${root}`);
  process.exit(1);
}
for (const f of files) {
  const raw = readFileSync(f, "utf8");
  const { data, content } = matter(raw);
  const issues: string[] = [];
  for (const key of REQUIRED) if (!(key in data)) issues.push(`missing frontmatter: ${key}`);
  if (data.runtimes && !Array.isArray(data.runtimes)) {
    issues.push(`runtimes must be a yaml list`);
  } else if (Array.isArray(data.runtimes)) {
    for (const r of data.runtimes) {
      if (!ALLOWED_RUNTIMES.has(r)) issues.push(`unknown runtime: ${r}`);
    }
  }
  const wordCount = content.trim().split(/\s+/).length;
  if (wordCount < 80) issues.push(`body too short (${wordCount} words, expected ≥80)`);
  if (wordCount > 2000) issues.push(`body suspiciously long (${wordCount} words, aim for 300–800)`);
  if (issues.length) {
    console.error(`✗ ${f}`);
    for (const i of issues) console.error(`    - ${i}`);
    fail++;
  } else {
    console.log(`✓ ${f}  (${wordCount} words, ${Array.isArray(data.runtimes) ? data.runtimes.length : 0} runtimes)`);
  }
}
if (fail > 0) {
  console.error(`${fail} skill(s) failed validation`);
  process.exit(1);
}
console.log(`${files.length} skill(s) valid`);
