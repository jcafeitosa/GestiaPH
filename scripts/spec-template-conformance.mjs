// Conformidade COMPLETA com o template (docs/templates/modulo-spec.md), separada de spec-ready (que mede só presença de IDs de RN).
// Mede, por spec de módulo: (1) RN em linha de tabela com ao menos 10 colunas (formato do template);
// (2) ao menos um ID de AC no formato M<n>-AC<nnn>; (3) ao menos um ID de backlog M<n>-B<nnn>.
// Uso: node scripts/spec-template-conformance.mjs
import { readFileSync, readdirSync } from "node:fs";
const dir = "docs/specs/modulos/";
const files = readdirSync(dir).filter((x) => /^M\d+-.*\.md$/.test(x) && !/anexo/.test(x)).sort((a, b) => Number(a.match(/^M(\d+)/)[1]) - Number(b.match(/^M(\d+)/)[1]));
let pass = 0;
const lines = [];
for (const f of files) {
  const mod = f.match(/^(M\d+)/)[1];
  const t = readFileSync(dir + f, "utf8");
  const rnRows = t.split("\n").filter((l) => new RegExp(`^\\|\\s*${mod}-R\\d{3}\\b`).test(l) && l.split("|").length - 2 >= 10).length;
  const ac = new Set([...t.matchAll(new RegExp(`\\b${mod}-AC\\d{3}\\b`, "g"))].map((m) => m[0])).size;
  const bl = new Set([...t.matchAll(new RegExp(`\\b${mod}-B\\d{3}\\b`, "g"))].map((m) => m[0])).size;
  const fails = [rnRows ? null : "RN sem tabela de 10 colunas", ac ? null : "sem AC", bl ? null : "sem backlog"].filter(Boolean);
  if (!fails.length) pass++;
  lines.push(`${fails.length ? "FAIL" : "PASS"} ${mod.padEnd(4)} ${fails.join("; ") || "-"}`);
}
console.log(`conformidade completa com o template: ${pass}/${files.length} passam`);
console.log(lines.join("\n"));
