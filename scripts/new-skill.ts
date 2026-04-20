#!/usr/bin/env bun
// Scaffold a new skill directory.
// Usage: bun run scripts/new-skill.ts <name> "<one-line description>"
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [name, description] = process.argv.slice(2);
if (!name || !description) {
  console.error(`usage: bun run scripts/new-skill.ts <name> "<description>"`);
  process.exit(2);
}
const dir = join("skills", name);
if (existsSync(dir)) {
  console.error(`skill already exists: ${dir}`);
  process.exit(1);
}
mkdirSync(dir, { recursive: true });
const body = `---
name: ${name}
description: ${description}
version: 0.1.0
runtimes: [claude-code, cursor, openclaw, hermes]
tags: []
requires:
  tools: []
---

# ${name}

## When to invoke

...

## What to do

...

## Hard rules

...
`;
writeFileSync(join(dir, "SKILL.md"), body);
console.log(`wrote ${dir}/SKILL.md`);
