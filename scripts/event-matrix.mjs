// Regera a matriz de eventos (blueprint 08) por ANÁLISE DE SINTAXE com a API do compilador TypeScript 5.9.
// Dependência: o pacote typescript@5.9.3 do bun store do repo (node_modules/.bun/typescript@5.9.3). Se faltar, rodar `bun install` em apps/api.
// Fontes: §7 de docs/specs/modulos/M*.md (anexos fora); código em apps/api/src e packages/*/src, sem testes.
// Classificação por nó:
//   emissor            = nome resolvido em argumento de chamada de emissão (emit, publish*, outbox*, enqueue*, *Event(),
//                        em type/topic de objeto que vai para contêiner de eventos, ou em INSERT em outbox (SQL literal);
//   emissor (chave dinâmica, não confirmado) = nome obtido por X[chave] em objeto constante (usa todos os valores);
//   nome divergente    = nome da spec difere do código por sufixo ou por `_` vs `.` (ex.: vendor.status_changed vs vendor.status.changed.v1);
//   referenciado       = nome em outro contexto (consumidor, filtro, união);
//   sem emissão localizada = nenhum literal ou constante resolvível em apps/api/src e packages/*/src.
// Resolve: literal; constante; propriedade de objeto constante; X[chave]; ternário; `??` e `||` (ambos os lados).
// Ignora: comentários, declarações de tipo/interface/alias, membros de tipo TS (`type: "x";`), e `type`/`topic` dentro de chamada de auditoria (regra rev3: auditoria acima de qualquer emissão).
// Ignora também `tabela.coluna` do texto da §7 quando tabela e coluna existem em pgTable (referência de banco, não nome de evento).
// Entrada da §7: MATRIX_SPEC_DIR (opcional) aponta outra pasta de specs, para verificar contra um snapshot congelado. A saída traz a impressão digital (sha256) da entrada.
// Limite: análise estática. Não prova execução nem ordem de transação. Não classifica consumidores um a um.
// Uso: node scripts/event-matrix.mjs
import { createRequire } from "node:module";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
const root = process.cwd();
const require = createRequire(import.meta.url);
const ts = require(join(root, "node_modules/.bun/typescript@5.9.3/node_modules/typescript"));

const specDir = process.env.MATRIX_SPEC_DIR ? resolve(process.env.MATRIX_SPEC_DIR) : join(root, "docs/specs/modulos");
const EVENTISH = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/;
const base = (s) => s.replace(/\.v\d+$/, "");
const stripLinks = (s) => s.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1"); // links markdown saem: o documento gerado fica em outra pasta e os caminhos relativos quebrariam o docs-check
const ok = (s) => typeof s === "string" && EVENTISH.test(base(s)) && !/^gestiaph\./.test(s) && !/\.(ts|tsx|js|json|md|sql)$/.test(s);
const norm = (s) => base(s).replace(/_/g, ".");
const isTest = (p) => /\.(test|spec)\.[tj]sx?$/.test(p) || /\/test\//.test(p) || /node_modules/.test(p);
const EMIT_CALL = /^(emit|publish[A-Za-z]*|outbox[A-Za-z]*|enqueue[A-Za-z]*|append[A-Za-z]*Events?)$|Event$/;
const AUDIT_CALL = /audit/i;

const walk = (dir, out = []) => {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) { if (e !== "node_modules") walk(p, out); }
    else if (/\.tsx?$/.test(e)) out.push(p);
  }
  return out;
};
const files = [...walk(join(root, "apps/api/src")), ...walk(join(root, "packages")).filter((p) => p.includes("/src/"))]
  .filter((p) => !isTest(p))
  .map((p) => ({ rel: relative(root, p), sf: ts.createSourceFile(p, readFileSync(p, "utf8"), ts.ScriptTarget.Latest, true) }));
// Colunas de tabela: pgTable("tabela", { x: tipo("coluna") }). `tabela.coluna` com as duas partes existentes é referência de banco.
const dbColumns = new Map();
for (const { sf } of files) {
  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "pgTable" && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) {
      const cols = dbColumns.get(node.arguments[0].text) || new Set();
      const collect = (n) => { if (ts.isCallExpression(n) && n.arguments[0] && ts.isStringLiteral(n.arguments[0])) cols.add(n.arguments[0].text); ts.forEachChild(n, collect); };
      if (node.arguments[1]) collect(node.arguments[1]);
      dbColumns.set(node.arguments[0].text, cols);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}
const isDbRef = (t) => { const parts = t.split("."); return parts.length === 2 && !!dbColumns.get(parts[0])?.has(parts[1]); };
const hasCall = (n) => { let found = false; const v = (x) => { if (found) return; if (ts.isCallExpression(x)) { found = true; return; } ts.forEachChild(x, v); }; v(n); return found; };
// Entrada da §7 (congelável por MATRIX_SPEC_DIR) e impressão digital
const specFiles = readdirSync(specDir).filter((x) => /^M\d+-.*\.md$/.test(x) && !/anexo/.test(x)).sort();
const specHash = createHash("sha256");
for (const f of specFiles) { specHash.update(f); specHash.update(readFileSync(join(specDir, f))); }
const specSha = specHash.digest("hex").slice(0, 16);
// Sem git (ex.: fixture fora de repositório) a impressão digital do código fica "n/d", e o script segue.
const gitOut = (args) => { try { return execFileSync("git", args, { cwd: root, stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return null; } };
const codeHead = gitOut(["rev-parse", "--short", "HEAD"]) ?? "n/d";
const codeStatus = gitOut(["status", "--porcelain", "--", "apps/api/src", "packages"]);
const codeDirty = codeStatus === null ? "n/d" : codeStatus.split("\n").filter(Boolean).length;

// §7 declaradas
const declared = [];
const skipped7 = []; // linhas de tabela da §7 sem nome de evento reconhecível: contadas e listadas, nunca descartadas em silêncio
const expanded7 = []; // abreviações expandidas (ex.: `finished.v1` com prefixo do nome anterior): listadas para revisão
for (const f of specFiles) {
  const mod = f.match(/^(M\d+)/)[1];
  let inSec7 = false;
  for (const l of readFileSync(join(specDir, f), "utf8").split("\n")) {
    if (/^## 7\./.test(l)) { inSec7 = true; continue; }
    if (/^## \d+\./.test(l) && inSec7) break;
    if (!inSec7) continue;
    // Bullet de declaração: "- `dominio.x.y` (...)" ou "- `a` e `b`". Nomes entre crases, notas entre parênteses ignoradas.
    // Bullet sem nome de evento é listado em "não entram", nunca descartado em silêncio.
    if (/^\s*[-*] /.test(l)) {
      const body = l.replace(/^\s*[-*] /, "").replace(/\([^)]*\)/g, "");
      const names = [...body.matchAll(/`([^`]+)`/g)].map((m) => m[1].trim()).filter((t) => /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+(\.v\d+)?$/.test(t));
      const dbHits = names.filter(isDbRef);
      const real = names.filter((t) => !isDbRef(t));
      for (const t of real) declared.push({ mod, raw: t, name: base(t), dir: null });
      for (const t of dbHits) skipped7.push(`${mod}: ${t} (referência de coluna de banco, não é nome de evento)`);
      if (!real.length && !dbHits.length) skipped7.push(`${mod}: ${stripLinks(l.trim()).slice(0, 120)} (bullet sem nome de evento)`);
      continue;
    }
    // Primeira coluna da tabela da §7. Aceita crase ou não; separadores `/` e `,` entre nomes; PascalCase com 2+ palavras (ex.: ParcelReceived).
    // Tópico MQTT de transporte (gestiaph/...) não é evento de domínio: fica listado à parte. O que não casa é listado, nunca descartado.
    const cells = l.split("|");
    if (!l.startsWith("|") || cells.length < 3) continue;
    const cell = cells[1].trim();
    if (/^(:?-+|event|evento|evento \/ tópico|tópico|topic|tipo)$/i.test(cell)) continue; // separador e cabeçalho
    if (/^none$/i.test(cell)) { skipped7.push(`${mod}: none (linha sem evento)`); continue; }
    // Direção da linha (coluna direction): "consumes" = consumidor declarado, não emissor.
    const dir = cells.map((c) => c.trim()).find((c) => /^(emits|consumes)$/.test(c)) ?? null;
    const startIdx = declared.length;
    if (/gestiaph\//.test(cell)) { skipped7.push(`${mod}: ${cell} (tópico MQTT de transporte, fora da matriz de eventos de domínio)`); continue; }
    // Notas entre parênteses saem antes de separar. Nome completo: domínio.agregado.fato(.vN), ou PascalCase com 2+ palavras.
    // Abreviação (ex.: `dian.x.requested / acknowledged`, `ads.c.paused.v1 / finished.v1`, `.revoked.v1`) expande pelo prefixo do último nome completo da célula; expansão fica listada.
    const tokens = cell.replace(/\([^)]*\)/g, "").split(/\s*[\/,·]\s*/).map((t) => t.replace(/`/g, "").trim()).filter(Boolean);
    const fullDotted = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+(\.v\d+)?$/;
    const pascal = /^[A-Z][a-z]+([A-Z][a-z]+)+$/;
    const shorthand = /^\.?[a-z][a-z0-9_]*(\.v\d+)?$/;
    let lastFull = null;
    for (const t of tokens) {
      if (isDbRef(t)) { skipped7.push(`${mod}: ${t} (referência de coluna de banco, não é nome de evento; célula: ${cell})`); continue; }
      if (pascal.test(t)) { declared.push({ mod, raw: t, name: t }); continue; }
      const segs = base(t).split(".").length;
      const sameDomain = lastFull && t.split(".")[0] === lastFull.split(".")[0];
      if (fullDotted.test(t) && !t.startsWith(".") && (!lastFull || sameDomain || segs >= 3)) {
        declared.push({ mod, raw: t, name: base(t) }); lastFull = base(t); continue;
      }
      if (lastFull && shorthand.test(t)) {
        const prefix = lastFull.split(".").slice(0, -1).join(".");
        const full = `${prefix}.${t.replace(/^\./, "")}`;
        declared.push({ mod, raw: full, name: base(full) });
        expanded7.push(`${mod}: \`${t}\` expandido para \`${full}\` (célula: ${cell})`);
        continue;
      }
      skipped7.push(`${mod}: ${t} (token sem nome de evento reconhecível; célula: ${cell})`);
    }
    if (!tokens.length) skipped7.push(`${mod}: ${cell} (célula sem token de evento)`);
    for (let i = startIdx; i < declared.length; i++) declared[i].dir = dir;
  }
}


// Passo 1: constantes (globais, incluindo importadas)
const constMap = new Map(), objMap = new Map();
const constInit = new Map(); // constantes cujo inicializador não é literal (ex.: ternário de PARCEL_EVENT_TYPES.x); resolvidas por nome global
const resolvingNames = new Set();
const unwrap = (n) => { while (n && (ts.isAsExpression(n) || ts.isParenthesizedExpression(n) || ts.isSatisfiesExpression?.(n))) n = n.expression; return n; };
const strVal = (n) => (n && (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) ? n.text : null);
for (const { sf } of files) {
  const visit = (node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      const init = unwrap(node.initializer);
      const s = strVal(init);
      if (s && ok(s)) constMap.set(node.name.text, base(s));
      else if (init && ts.isIdentifier(node.name) && !ts.isObjectLiteralExpression(init)) constInit.set(node.name.text, [...(constInit.get(node.name.text) || []), init]);
      if (init && ts.isObjectLiteralExpression(init)) {
        const m = new Map();
        for (const p of init.properties) if (ts.isPropertyAssignment(p) && ts.isIdentifier(p.name)) {
          const v = strVal(unwrap(p.initializer));
          if (v && ok(v)) m.set(p.name.text, base(v));
        }
        if (m.size) objMap.set(node.name.text, m);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

// Resolve expressão -> [{name, dyn}]
const resolveK = (n) => {
  n = unwrap(n);
  if (!n) return [];
  const s = strVal(n);
  if (s) return ok(s) ? [{ name: base(s), dyn: false }] : [];
  if (ts.isIdentifier(n)) {
    if (constMap.has(n.text)) return [{ name: constMap.get(n.text), dyn: false }];
    if (resolvingNames.has(n.text)) return []; // guarda contra ciclo
    resolvingNames.add(n.text);
    try { return (constInit.get(n.text) || []).flatMap((i) => resolveK(i)); } finally { resolvingNames.delete(n.text); }
  }
  if (ts.isPropertyAccessExpression(n) && ts.isIdentifier(n.expression)) {
    const m = objMap.get(n.expression.text);
    return m && m.has(n.name.text) ? [{ name: m.get(n.name.text), dyn: false }] : [];
  }
  if (ts.isElementAccessExpression(n) && ts.isIdentifier(n.expression) && objMap.has(n.expression.text)) {
    return [...objMap.get(n.expression.text).values()].map((name) => ({ name, dyn: true }));
  }
  if (ts.isConditionalExpression(n)) return [...resolveK(n.whenTrue), ...resolveK(n.whenFalse)];
  if (ts.isBinaryExpression(n) && (n.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken || n.operatorToken.kind === ts.SyntaxKind.BarBarToken)) {
    return [...resolveK(n.left), ...resolveK(n.right)];
  }
  return [];
};
const calleeName = (c) => (ts.isIdentifier(c) ? c.text : ts.isPropertyAccessExpression(c) ? c.name.text : "");
// Regra (v6 rev3): type/topic é registro de auditoria se houver chamada de auditoria acima dele ANTES de qualquer chamada de emissão.
// Ex.: appendAuditEntry(db.insert({type})) é auditoria; emit(wrap(appendAuditEntry(db.insert({type})))) também; appendAuditEntry(emit({type})) é evento.
const AUDIT_IN_CHAIN = (node) => {
  for (let p = node.parent; p; p = p.parent) {
    if (!ts.isCallExpression(p)) continue;
    const nm = calleeName(p.expression);
    if (EMIT_CALL.test(nm)) return false;
    if (AUDIT_CALL.test(nm)) return true;
  }
  return false;
};
const inEventContainer = (node, sf) => {
  let p = node.parent;
  for (let i = 0; p && i < 8; i++, p = p.parent) {
    if (ts.isCallExpression(p)) {
      const nm = calleeName(p.expression);
      if (nm === "push" && ts.isPropertyAccessExpression(p.expression) && /event/i.test(p.expression.expression.getText(sf))) return true;
      if (EMIT_CALL.test(nm)) return true;
    }
    if (ts.isVariableDeclaration(p) && ts.isIdentifier(p.name) && /event/i.test(p.name.text)) return true;
    if (ts.isPropertyAssignment(p) && ts.isIdentifier(p.name) && p.name.text === "events") return true;
  }
  return false;
};

// Passo 2: classificação
const emitters = new Map(), referenced = new Map();
const add = (map, name, loc, dyn = false) => { if (!map.has(name)) map.set(name, []); map.get(name).push(dyn ? `[dyn] ${loc}` : loc); };
const loc = (sf, rel, node) => `${rel}:${sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1}`;
for (const { sf, rel } of files) {
  const walkNode = (node) => {
    if (ts.isTypeNode(node) || ts.isImportDeclaration(node) || ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)) return;
    if (ts.isCallExpression(node)) {
      const name = calleeName(node.expression);
      // Chamada de auditoria não é emissão, mas seus argumentos são percorridos: emit(...) aninhado continua contando.
      // type/topic dentro de auditoria é descartado por AUDIT_IN_CHAIN (auditoria acima de qualquer emissão).
      if (AUDIT_CALL.test(name)) { node.arguments.forEach((arg) => walkNode(arg)); walkNode(node.expression); return; }
      const isEmit = EMIT_CALL.test(name);
      node.arguments.forEach((arg) => {
        if (isEmit) for (const r of resolveK(arg)) add(emitters, r.name, loc(sf, rel, arg), r.dyn);
        collectEmit(arg, isEmit);
        walkNode(arg);
      });
      walkNode(node.expression);
      return;
    }
    if (ts.isPropertyAssignment(node) && ts.isIdentifier(node.name) && (node.name.text === "type" || node.name.text === "topic")) {
      const rs = resolveK(node.initializer);
      if (rs.length) {
        // type/topic de auditoria não vira emissor nem referência; a string não desce para o passo de referência.
        if (!AUDIT_IN_CHAIN(node)) for (const r of rs) add(inEventContainer(node, sf) ? emitters : referenced, r.name, loc(sf, rel, node), r.dyn);
        return;
      }
    }
    if (ts.isVariableDeclaration(node) && node.initializer && ts.isIdentifier(node.name) && (constMap.has(node.name.text) || objMap.has(node.name.text) || constInit.has(node.name.text)) && !ts.isObjectLiteralExpression(unwrap(node.initializer))) {
      // Definição de constante não conta como referência (como antes), mas inicializador com chamada é percorrido: emit() dentro dele não some.
      if (hasCall(node.initializer)) walkNode(node.initializer);
      return;
    }
    const sqlText = strVal(node) || (ts.isTemplateExpression(node) ? node.getText(sf) : null);
    if (sqlText && /insert\s+into\s+\w*outbox/i.test(sqlText)) {
      for (const m of sqlText.matchAll(/['"]([a-z][a-z0-9_]*(?:\.[a-z0-9_]+)+)['"]/g)) if (ok(m[1])) add(emitters, base(m[1]), loc(sf, rel, node));
    }
    for (const r of resolveK(node)) add(referenced, r.name, loc(sf, rel, node), r.dyn);
    ts.forEachChild(node, walkNode);
  };
  // v6: type/topic só conta se estiver em argumento de chamada de emissão (inEmit) ou em contêiner de eventos.
  const collectEmit = (arg, inEmit) => {
    const visit = (n) => {
      if (ts.isPropertyAssignment(n) && ts.isIdentifier(n.name) && (n.name.text === "type" || n.name.text === "topic") && (inEmit || inEventContainer(n, sf)) && !AUDIT_IN_CHAIN(n)) {
        for (const r of resolveK(n.initializer)) add(emitters, r.name, loc(sf, rel, n), r.dyn);
      }
      ts.forEachChild(n, visit);
    };
    visit(arg);
  };
  walkNode(sf);
}

// Passo 3: casamento spec x código
const emittedNames = [...emitters.keys()];
const divergentFor = (declName) => emittedNames.find((k) => k !== declName && (k.endsWith("." + declName) || norm(k) === norm(declName)));
const rows = declared.map((d) => {
  const e = emitters.get(d.name) || [];
  const r = referenced.get(d.name) || [];
  const div = !e.length ? divergentFor(d.name) : undefined;
  let status, evidence;
  if (d.dir === "consumes") {
    // Linha declarada como consumidor: não é produção, não entra na contagem de emissão.
    status = "consumidor declarado (matriz não classifica consumidores)";
    evidence = "-";
  } else if (e.length) {
    const allDyn = e.every((x) => x.startsWith("[dyn] "));
    status = allDyn ? "emissor por chave dinâmica (não confirmado)" : "emissor";
    evidence = e[0].replace("[dyn] ", "");
  } else if (div) {
    status = `nome divergente (código: \`${div}\`)`;
    evidence = emitters.get(div)[0].replace("[dyn] ", "");
  } else if (r.length) {
    status = "referenciado";
    evidence = r[0];
  } else {
    status = "sem emissão localizada";
    evidence = "-";
  }
  return { ...d, status, evidence, div };
});
const divergedCode = new Set(rows.filter((r) => r.div).map((r) => r.div));
const declNames = new Set(declared.map((d) => d.name));
const undeclared = emittedNames.filter((n) => !declNames.has(n) && !divergedCode.has(n)).sort();
const isDynOnly = (n) => emitters.get(n).every((x) => x.startsWith("[dyn] "));
const undeclaredConfirmed = undeclared.filter((n) => !isDynOnly(n));
const undeclaredDyn = undeclared.filter(isDynOnly);
const cnt = (p) => rows.filter(p).length;

console.log(`- Entrada: ${specFiles.length} arquivos de §7 ${specDir.startsWith(root) ? relative(root, specDir) : "(MATRIX_SPEC_DIR, fora do repo)"}, sha256 ${specSha}. Código: HEAD ${codeHead}, ${codeDirty} caminho(s) com alteração não commitada em apps/api/src e packages.`);
console.log(`- Entradas de evento declaradas na §7 (tabela e bullets; cada nome conta): ${rows.length}; nomes distintos: ${new Set(declared.map((d) => d.name)).size}. Entradas da §7 sem nome de evento reconhecível (ignoradas, listadas no fim): ${skipped7.length}.`);
console.log(`- Emissor: ${cnt((r) => r.status === "emissor")}. Emissor por chave dinâmica (não confirmado): ${cnt((r) => r.status.includes("dinâmica"))}. Nome divergente: ${cnt((r) => r.status.startsWith("nome divergente"))}. Referenciado: ${cnt((r) => r.status === "referenciado")}. Sem emissão localizada: ${cnt((r) => r.status === "sem emissão localizada")}. Consumidor declarado (não classificado): ${cnt((r) => r.status.startsWith("consumidor"))}.`);
console.log(`- Emitidos no código sem declaração na §7 (excluídos os divergentes): ${undeclared.length}, dos quais ${undeclaredConfirmed.length} confirmados e ${undeclaredDyn.length} vindos de chave dinâmica (não confirmados: a chave pode não ser usada).\n`);
console.log("## Por módulo\n");
console.log("| Módulo | Evento declarado | Status | Evidência (arquivo:linha) |");
console.log("| --- | --- | --- | --- |");
for (const r of rows) console.log(`| ${r.mod} | \`${r.raw}\` | ${r.status} | ${r.evidence} |`);
console.log("\n## Emitidos no código sem declaração na §7\n");
for (const n of undeclared) console.log(`- \`${n}\`${isDynOnly(n) ? " (chave dinâmica, não confirmado)" : ""} — ${emitters.get(n)[0].replace("[dyn] ", "")}`);
console.log("\n## Linhas de tabela da §7 sem nome de evento reconhecível (não entram na matriz)\n");
for (const s of skipped7) console.log(`- ${stripLinks(s)}`);
console.log("\n## Abreviações expandidas na §7 (conferir com o dono do módulo)\n");
for (const s of expanded7) console.log(`- ${stripLinks(s)}`);
