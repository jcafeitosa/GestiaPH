import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const [outputDirectory, templatePath, renderedPath] = process.argv.slice(2);
if (!outputDirectory || !templatePath || !renderedPath) {
  throw new Error("Usage: generate-csp-hashes.mjs <dist-directory> <nginx-template> <output>");
}

const hashes = { script: new Set(), style: new Set() };
let htmlFiles = 0;

async function collectHtml(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      await collectHtml(path);
    } else if (entry.isFile() && entry.name.endsWith(".html")) {
      htmlFiles += 1;
      const html = await readFile(path, "utf8");
      const inlineElement = /<(script|style)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi;
      for (const match of html.matchAll(inlineElement)) {
        const [, tag, attributes, content] = match;
        if (tag.toLowerCase() === "script" && /\bsrc\s*=/i.test(attributes)) continue;
        const kind = tag.toLowerCase() === "script" ? "script" : "style";
        const digest = createHash("sha256").update(content, "utf8").digest("base64");
        hashes[kind].add(`'sha256-${digest}'`);
      }

      const tags = html.matchAll(/<([a-z][^\s/>]*)(\s[^>]*)?>/gi);
      for (const [, tag, attributes = ""] of tags) {
        if (/\bstyle\s*=/i.test(attributes)) {
          throw new Error(`Inline style attribute is not covered by element hashes: ${path} <${tag}>`);
        }
        if (/\bon[a-z]+\s*=/i.test(attributes)) {
          throw new Error(`Inline event handler is not covered by script hashes: ${path} <${tag}>`);
        }
      }
    }
  }
}

await collectHtml(outputDirectory);
if (htmlFiles === 0) throw new Error(`No built HTML files found in ${outputDirectory}`);

const template = await readFile(templatePath, "utf8");
if (!template.includes("__SCRIPT_HASHES__") || !template.includes("__STYLE_HASHES__")) {
  throw new Error(`CSP hash placeholders are missing from ${templatePath}`);
}
const render = (set) => [...set].sort().join(" ");
const rendered = template
  .replaceAll("__SCRIPT_HASHES__", render(hashes.script))
  .replaceAll("__STYLE_HASHES__", render(hashes.style));
await writeFile(renderedPath, rendered);
console.log(`Generated CSP hashes from ${htmlFiles} HTML files (${hashes.script.size} scripts, ${hashes.style.size} styles).`);
