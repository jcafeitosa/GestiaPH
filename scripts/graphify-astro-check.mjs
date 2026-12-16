#!/usr/bin/env bun
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { graphifyBin, root, venvDir } from "./graphify-env.mjs";

// Guards Astro coverage in the Graphify index (issue #656): every .astro file
// must extract without parse_errors, frontmatter symbols/imports and client
// script imports must survive, and no file may collapse to its file node.
// Covers embedded samples (frontmatter, template expressions, client script,
// self-closing external script) plus every real marketing .astro file.
// See docs/graphify/README.md.

const isWin = process.platform === "win32";
const python = join(venvDir, isWin ? "Scripts" : "bin", isWin ? "python.exe" : "python");

if (!existsSync(graphifyBin) || !existsSync(python)) {
  console.error(
    "graphify astro-check: Graphify venv not found — run `bun install` first " +
      "(postinstall creates .graphify/.venv), then re-run `bun run graphify:astro-check`.",
  );
  process.exit(1);
}

const sampleDir = mkdtempSync(join(tmpdir(), "graphify-astro-"));
try {
  writeFileSync(
    join(sampleDir, "Hero.astro"),
    "---\ninterface Props { title: string }\n---\n<h1>{Astro.props.title}</h1>\n",
  );
  writeFileSync(
    join(sampleDir, "Sample.astro"),
    [
      "---",
      'import Hero from "./Hero.astro";',
      "interface Props { title: string }",
      "const { title } = Astro.props;",
      'const items = ["a", "b"];',
      "const analyticsOn = true;",
      "---",
      "<main>",
      "  <Hero title={title} />",
      "  {items.map((i) => <li>{i}</li>)}",
      "  {",
      "    analyticsOn && (",
      '      <script defer src="https://example.com/script.js" />',
      "    )",
      "  }",
      "</main>",
      "<script>",
      '  import { track } from "./track";',
      '  track("view");',
      "</script>",
      '<script is:inline>',
      "  try { localStorage.getItem('theme'); } catch {}",
      "</script>",
      "",
    ].join("\n"),
  );

  const marketingSrc = join(root, "apps", "marketing", "src");
  const marketingFiles = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(".astro")) marketingFiles.push(full);
    }
  };
  if (existsSync(marketingSrc)) walk(marketingSrc);
  marketingFiles.sort();

  const targets = [
    { file: join(sampleDir, "Sample.astro"), sample: true },
    { file: join(sampleDir, "Hero.astro"), sample: true },
    ...marketingFiles.map((file) => ({ file, sample: false })),
  ];

  const pyCode = [
    "import json, sys",
    "from pathlib import Path",
    "from graphify.extract import extract_astro",
    "out = []",
    "for raw in sys.argv[1:]:",
    "    p = Path(raw)",
    "    r = extract_astro(p)",
    "    out.append({",
    "        'file': str(p),",
    "        'labels': [n.get('label') for n in r.get('nodes', [])],",
    "        'edges': [",
    "            {'target': e.get('target'), 'target_file': e.get('target_file', '')}",
    "            for e in r.get('edges', [])",
    "        ],",
    "        'parse_errors': r.get('parse_errors'),",
    "    })",
    "print(json.dumps(out))",
  ].join("\n");

  const result = spawnSync(python, ["-c", pyCode, ...targets.map((t) => t.file)], {
    cwd: root,
    encoding: "utf8",
  });
  if (result.error || result.status !== 0) {
    const detail = (result.stderr || result.error?.message || "unknown error").trim();
    console.error(`graphify astro-check: extraction failed: ${detail}`);
    process.exit(1);
  }

  const extracted = new Map(JSON.parse(result.stdout.trim().split("\n").pop()).map((r) => [r.file, r]));
  const failures = [];

  for (const { file, sample } of targets) {
    const label = relative(root, file).startsWith("..") ? file : relative(root, file);
    const r = extracted.get(file);
    if (!r) {
      failures.push(`${label}: no extraction result`);
      continue;
    }
    if (r.parse_errors) {
      failures.push(
        `${label}: parse_errors ${JSON.stringify(r.parse_errors)} (labels: ${r.labels.join(", ") || "none"})`,
      );
    }
    if (r.labels.length <= 1 && r.edges.length === 0) {
      // Import-only frontmatter (file node + import edges) and markup-only
      // files (no frontmatter/script) legitimately extract no symbols; only
      // flag files that HAD code regions but produced neither.
      const text = readFileSync(file, "utf8");
      const scriptTag = "<" + "script";
      const hasCodeRegions = /^\s*---/.test(text) || text.toLowerCase().includes(scriptTag);
      if (hasCodeRegions) {
        failures.push(`${label}: only file node extracted, symbols/imports lost`);
      }
    }
    if (sample && file.endsWith("Sample.astro")) {
      if (!r.edges.some((e) => String(e.target_file).endsWith("Hero.astro"))) {
        failures.push("Sample.astro: frontmatter import of Hero.astro not preserved");
      }
      if (!r.labels.includes("Props") || !r.labels.includes("items")) {
        failures.push(`Sample.astro: frontmatter symbols lost (labels: ${r.labels.join(", ")})`);
      }
      if (!r.labels.some((l) => typeof l === "string" && l.includes("track"))) {
        failures.push("Sample.astro: client <script> import of ./track not preserved");
      }
    }
  }

  if (failures.length) {
    for (const f of failures) console.error(`graphify astro-check: ${f}`);
    console.error(
      "graphify astro-check: Astro coverage regressed — see docs/graphify/README.md " +
        "(scripts/graphify-astro-patch.py, .graphify/VERSION pin).",
    );
    process.exit(1);
  }

  console.log(
    `graphify astro-check: ok (${targets.length} .astro files, 0 parse errors, frontmatter/script imports preserved)`,
  );
} finally {
  rmSync(sampleDir, { recursive: true, force: true });
}
