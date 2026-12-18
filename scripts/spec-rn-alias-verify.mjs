// Verifica que a alteração de spec-rn-alias.mjs é puramente aditiva: reverte cada alias e compara com o backup.
// Uso: node scripts/spec-rn-alias-verify.mjs <dir-backup>
import { readFileSync, readdirSync } from "node:fs";
const [, , backup] = process.argv;
const dir = "docs/specs/modulos/";
const revert = (t) => t
  .replace(/\*\*M\d+-R\d{3} \(RN-(\d+)\)([.:]?)\*\*/g, "**RN-$1$2**")
  .replace(/\*\*M\d+-R\d{3} \(RN-(\d+)\)\*\*/g, "**RN-$1**")
  .replace(/^(\s*)- M\d+-R\d{3} \(RN-(\d+)\)/gm, "$1- RN-$2")
  .replace(/^M\d+-R\d{3} \(RN-(\d+)\)( \([^)]*\))?([:.])/gm, (_, k, q, p) => `RN-${k}${q || ""}${p}`)
  .replace(/^\| M\d+-R\d{3} \(RN-(\d+)\)/gm, "| RN-$1");
let bad = 0, same = 0;
for (const f of readdirSync(dir).filter((x) => /^M\d+-.*\.md$/.test(x) && !/anexo/.test(x))) {
  const now = readFileSync(dir + f, "utf8");
  const before = readFileSync(`${backup}/${f}`, "utf8");
  if (now === before) { same++; continue; }
  if (revert(now) === before) continue;
  bad++; console.log("NAO ADITIVO:", f);
}
console.log(`aditivo ok; sem mudança: ${same}; não aditivo: ${bad}`);
