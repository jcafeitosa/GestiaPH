#!/usr/bin/env node
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const template = join(root, "docs", "templates", "brain");
const target = join(root, "brain");

if (existsSync(target)) {
  console.log("brain:bootstrap: brain/ already exists — no changes");
  process.exit(0);
}

if (!existsSync(template)) {
  console.error("brain:bootstrap: missing docs/templates/brain");
  process.exit(1);
}

mkdirSync(target, { recursive: true });
cpSync(template, target, { recursive: true });
console.log("brain:bootstrap: created brain/ from docs/templates/brain");
console.log("Open Knowledge: open this repo in OK Desktop or run the open-knowledge MCP (.mcp.json)");