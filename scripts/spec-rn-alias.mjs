// Adiciona o alias M<n>-R<nnn> às DEFINIÇÕES de RN nas specs de módulo: bullet, parágrafo em negrito,
// parágrafo "RN-n:" ou linha de tabela. Não altera citações no meio do texto. Uso: node scripts/spec-rn-alias.mjs [--apply]
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const dir = "docs/specs/modulos/";
const apply = process.argv.includes("--apply");
const pad = (n) => String(n).padStart(3, "0");
const rules = [
  { re: /^(\s*- )\*\*RN-(\d+)([.:]?)\*\*/, to: (mod, pre, k, p) => `${pre}**M${mod}-R${pad(k)} (RN-${k})${p}**` },
  { re: /^(\s*- )RN-(\d+)\b/, to: (mod, pre, k) => `${pre}M${mod}-R${pad(k)} (RN-${k})` },
  { re: /^\*\*RN-(\d+)\*\*/, to: (mod, k) => `**M${mod}-R${pad(k)} (RN-${k})**` },
  { re: /^\| RN-(\d+)\b/, to: (mod, k) => `| M${mod}-R${pad(k)} (RN-${k})` },
  { re: /^RN-(\d+)( \([^)]*\))?([:.])/, to: (mod, k, q, p) => `M${mod}-R${pad(k)} (RN-${k})${q || ""}${p}` },
];
let total = 0;
const report = [];
for (const f of readdirSync(dir).filter((x) => /^M\d+-.*\.md$/.test(x) && !/anexo/.test(x)).sort()) {
  const mod = f.match(/^M(\d+)/)[1];
  let n = 0;
  const out = readFileSync(dir + f, "utf8").split("\n").map((l) => {
    for (const r of rules) {
      const m = l.match(r.re);
      if (m) { n++; return l.replace(r.re, (...a) => r.to(mod, ...a.slice(1, m.length))); }
    }
    return l;
  });
  total += n;
  report.push(`${f}: ${n}`);
  if (apply && n) writeFileSync(dir + f, out.join("\n"));
}
console.log(report.filter((r) => !r.endsWith(": 0")).join("\n"));
console.log(`total definições ${apply ? "alteradas" : "a alterar"}: ${total}; specs sem definição nova: ${report.filter((r) => r.endsWith(": 0")).length}`);
