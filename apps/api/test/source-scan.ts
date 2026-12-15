// Token-level source scanner for the static guards (RF-101, #373; reused by the RF-100 cleanup
// guard in db-cleanup-guard.test.ts). Token-level, not a full parse: see scanSource.
import { createScanner, LanguageVariant, SyntaxKind } from "typescript/unstable/ast";

// Raw client methods. A `<db>.<method>` call bypasses withTenantContext / withTenantRequest unless it runs on a tx.
const RAW_DB_METHODS = new Set(["select", "insert", "update", "delete", "execute", "transaction", "query", "unsafe"]);
// Methods whose string argument is SQL text worth scanning for tenant table names.
const SQL_TEXT_METHODS = new Set(["raw", "identifier", "execute", "query", "unsafe"]);

export interface ScanToken { kind: number; text: string; value: string; pos: number }

/**
 * Tokenizes TypeScript source with the TypeScript scanner, keeping template-substitution and
 * regex-literal tracking intact (a regex containing a backtick must not desync the scan). Throws
 * instead of hanging if the scanner ever fails to terminate.
 */
export function tokenizeSource(source: string): ScanToken[] {
  const tokens: ScanToken[] = [];
  const scanner = createScanner(true, LanguageVariant.Standard, source);
  const tplStack: number[] = [];
  // The raw scanner reads `/` as division; a regex literal (which may contain backticks or `${`)
  // must be rescanned as one token where a regex can start, or the template tracking below desyncs
  // and the scan never terminates (observability/redact.ts has a backtick inside a regex class).
  const REGEX_ALLOWED_PREV = new Set<number>([
    SyntaxKind.OpenParenToken, SyntaxKind.OpenBraceToken, SyntaxKind.OpenBracketToken,
    SyntaxKind.CommaToken, SyntaxKind.SemicolonToken, SyntaxKind.ColonToken, SyntaxKind.QuestionToken,
    SyntaxKind.EqualsToken, SyntaxKind.PlusEqualsToken, SyntaxKind.MinusEqualsToken,
    SyntaxKind.AsteriskEqualsToken, SyntaxKind.PercentEqualsToken, SyntaxKind.AmpersandAmpersandToken,
    SyntaxKind.BarBarToken, SyntaxKind.PlusToken, SyntaxKind.MinusToken, SyntaxKind.AsteriskToken,
    SyntaxKind.PercentToken, SyntaxKind.AmpersandToken, SyntaxKind.BarToken, SyntaxKind.CaretToken,
    SyntaxKind.LessThanToken, SyntaxKind.GreaterThanToken, SyntaxKind.EqualsEqualsToken,
    SyntaxKind.ExclamationEqualsToken, SyntaxKind.LessThanLessThanToken, SyntaxKind.GreaterThanGreaterThanToken,
    SyntaxKind.EqualsGreaterThanToken, SyntaxKind.ExclamationToken, SyntaxKind.TildeToken,
    SyntaxKind.ReturnKeyword, SyntaxKind.TypeOfKeyword, SyntaxKind.CaseKeyword, SyntaxKind.DeleteKeyword,
    SyntaxKind.VoidKeyword, SyntaxKind.InKeyword, SyntaxKind.OfKeyword, SyntaxKind.InstanceOfKeyword,
    SyntaxKind.NewKeyword, SyntaxKind.ThrowKeyword, SyntaxKind.YieldKeyword, SyntaxKind.AwaitKeyword,
    SyntaxKind.DoKeyword, SyntaxKind.ElseKeyword, SyntaxKind.TemplateHead, SyntaxKind.TemplateMiddle,
  ]);
  let kind = scanner.scan();
  let prevKind: number | undefined;
  let steps = 0;
  const stepCap = source.length * 4 + 10_000;
  while (kind !== SyntaxKind.EndOfFile) {
    if (++steps > stepCap) throw new Error("tokenizeSource: scanner did not terminate (template/regex desync)");
    if (kind === SyntaxKind.SlashToken && (prevKind === undefined || REGEX_ALLOWED_PREV.has(prevKind))) {
      const rt = scanner.reScanSlashToken();
      if (rt === SyntaxKind.RegularExpressionLiteral) {
        tokens.push({ kind: rt, text: scanner.getTokenText(), value: scanner.getTokenValue(), pos: scanner.getTokenStart() });
        prevKind = rt;
        kind = scanner.scan();
        continue;
      }
      kind = rt;
    }
    tokens.push({ kind, text: scanner.getTokenText(), value: scanner.getTokenValue(), pos: scanner.getTokenStart() });
    if (kind === SyntaxKind.TemplateHead) {
      tplStack.push(0);
    } else if (kind === SyntaxKind.OpenBraceToken && tplStack.length > 0) {
      tplStack[tplStack.length - 1] = tplStack[tplStack.length - 1]! + 1;
    } else if (kind === SyntaxKind.CloseBraceToken && tplStack.length > 0) {
      if (tplStack[tplStack.length - 1] === 0) {
        const rt = scanner.reScanTemplateToken(false);
        tokens.push({ kind: rt, text: scanner.getTokenText(), value: scanner.getTokenValue(), pos: scanner.getTokenStart() });
        prevKind = rt;
        if (rt === SyntaxKind.TemplateTail) tplStack.pop();
        kind = scanner.scan();
        continue;
      }
      tplStack[tplStack.length - 1] = tplStack[tplStack.length - 1]! - 1;
    }
    prevKind = kind;
    kind = scanner.scan();
  }
  return tokens;
}

export interface SourceScan {
  /** 1-based line of the first raw-db call, or null when the file never calls the raw client. */
  rawDbLine: number | null;
  /** Tenant tables the file references: schema imports (any alias), namespace members, or SQL text. */
  referencedTables: Set<string>;
  /** Names imported from tenant/owner-write.ts (their scope is enforced by owner-helpers-scope.test.ts). */
  ownerWriteImports: string[];
  /** Whether the file imports (or namespace-accesses) enterOwnerTenantScope from tenant/rls.ts (enforced by guard 4b). */
  enterOwnerScopeImports: string[];
}

/**
 * One-file token scan for section 4/4b. `dbNameToExport` maps a snake_case DB table name to its
 * schema.ts export. Pure over the source text, so the guard's own coverage is unit-tested below on
 * synthetic sources (alias, namespace, SQL string) instead of only trusted.
 *
 * Token-level, not a full parse: it resolves import bindings (any alias, namespace imports), local
 * `const c = db` aliases, `schema.<table>` namespace members, and SQL text (template literals plus
 * string arguments of raw/identifier/execute-like calls). It cannot resolve re-exports through
 * another module, dynamic import() destructuring, or a table name split across concatenated
 * strings — sections 1-3 prove the database side against those.
 */
export function scanSource(
  source: string,
  tenantExports: Set<string>,
  dbNameToExport: Map<string, string>,
): SourceScan {
  const tokens = tokenizeSource(source);

  const lineStarts = [0];
  for (let i = 0; i < source.length; i++) if (source.charCodeAt(i) === 10) lineStarts.push(i + 1);
  const lineAt = (pos: number): number => {
    let lo = 0;
    let hi = lineStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (lineStarts[mid]! <= pos) lo = mid; else hi = mid - 1;
    }
    return lo + 1;
  };

  const dbAliases = new Set<string>();
  const dbNamespaces = new Set<string>();
  const schemaNamespaces = new Set<string>();
  const rlsNamespaces = new Set<string>();
  const referencedTables = new Set<string>();
  const ownerWriteImports: string[] = [];
  const enterOwnerScopeImports: string[] = [];

  const isIdent = (tok: ScanToken | undefined, text?: string): tok is ScanToken =>
    tok !== undefined && tok.kind === SyntaxKind.Identifier && (text === undefined || tok.text === text);

  // Import clauses: `import ... from "mod"` — resolve bindings per module.
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i]?.kind !== SyntaxKind.ImportKeyword) continue;
    // Dynamic import() and import.meta are not declarations.
    if (tokens[i + 1]?.kind === SyntaxKind.OpenParenToken || tokens[i + 1]?.kind === SyntaxKind.DotToken) continue;
    let j = i + 1;
    if (tokens[j]?.text === "type" && tokens[j + 1]?.kind === SyntaxKind.OpenBraceToken) j++;
    const clause: ScanToken[] = [];
    while (j < tokens.length && tokens[j]?.kind !== SyntaxKind.StringLiteral && tokens[j]?.kind !== SyntaxKind.SemicolonToken) {
      clause.push(tokens[j]!);
      j++;
    }
    if (tokens[j]?.kind !== SyntaxKind.StringLiteral) continue;
    const mod = tokens[j]!.value;
    // Same-directory forms (`./client.ts` from inside db/, `./rls.ts` from inside tenant/) resolve
    // to the same modules, so they match too — otherwise a db/ file importing its own client would
    // slip the raw-db check, and tenant/owner-write.ts (imports `./rls.ts`) would be invisible to 4b.
    const isClient = /(^|\/)db\/client(\.ts)?$/.test(mod) || /^\.\/client(\.ts)?$/.test(mod);
    const isSchema = /(^|\/)db\/schema(\.ts)?$/.test(mod) || /^\.\/schema(\.ts)?$/.test(mod);
    const isOwnerWrite = /(^|\/)owner-write(\.ts)?$/.test(mod);
    const isRls = /(^|\/)tenant\/rls(\.ts)?$/.test(mod) || /^\.\/rls(\.ts)?$/.test(mod);
    const record = (imported: string, local: string): void => {
      if (isClient && imported === "db") dbAliases.add(local);
      if (isSchema && tenantExports.has(imported)) referencedTables.add(imported);
      if (isOwnerWrite) ownerWriteImports.push(imported);
      if (isRls && imported === "enterOwnerTenantScope") enterOwnerScopeImports.push(imported);
    };
    for (let k = 0; k < clause.length; k++) {
      const tok = clause[k]!;
      if (tok.kind === SyntaxKind.AsteriskToken) {
        // `* as ns`
        if (clause[k + 1]?.kind === SyntaxKind.AsKeyword && isIdent(clause[k + 2])) {
          if (isClient) dbNamespaces.add(clause[k + 2]!.text);
          if (isSchema) schemaNamespaces.add(clause[k + 2]!.text);
          if (isRls) rlsNamespaces.add(clause[k + 2]!.text);
        }
        continue;
      }
      if (tok.kind === SyntaxKind.OpenBraceToken) {
        while (k + 1 < clause.length && clause[k + 1]?.kind !== SyntaxKind.CloseBraceToken) {
          k++;
          const entry = clause[k]!;
          if (entry.kind === SyntaxKind.CommaToken) continue;
          if (entry.text === "type" && isIdent(clause[k + 1]) && clause[k + 1]?.text !== "as") { k++; continue; }
          if (!isIdent(entry)) continue;
          const imported = entry.text;
          let local = imported;
          if (clause[k + 1]?.kind === SyntaxKind.AsKeyword && isIdent(clause[k + 2])) {
            local = clause[k + 2]!.text;
            k += 2;
          }
          record(imported, local);
        }
        continue;
      }
      if (isIdent(tok) && tok.text !== "type") {
        // Default import: the imported name is the default export, never `db`/a tenant table here,
        // but owner-write defaults do not exist either; record only affects owner/rls named checks,
        // which a default binding cannot satisfy, so nothing to do.
        void tok;
      }
    }
  }

  // Local aliases: `const c = db` (any Ident = Ident whose right side is a known db alias, not a
  // property assignment). Two rounds cover short chains.
  for (let round = 0; round < 2; round++) {
    for (let i = 1; i + 1 < tokens.length; i++) {
      const lhs = tokens[i]!;
      const rhs = tokens[i + 2]!;
      if (
        isIdent(lhs) &&
        tokens[i + 1]?.kind === SyntaxKind.EqualsToken &&
        tokens[i - 1]?.kind !== SyntaxKind.DotToken &&
        isIdent(rhs) &&
        dbAliases.has(rhs.text)
      ) {
        dbAliases.add(lhs.text);
      }
    }
  }

  const dbNames = [...dbNameToExport.keys()].sort((a, b) => b.length - a.length);
  const sqlNameRe = dbNames.length > 0
    ? new RegExp(`(^|[^A-Za-z0-9_])"?(${dbNames.join("|")})"?([^A-Za-z0-9_]|$)`, "g")
    : null;
  const referencedInSqlText = (text: string): void => {
    if (!sqlNameRe) return;
    for (const match of text.matchAll(sqlNameRe)) {
      const exported = match[2] ? dbNameToExport.get(match[2]) : undefined;
      if (exported) referencedTables.add(exported);
    }
  };

  // Index of the `(` opening a call whose callee name sits at `nameIdx`, skipping an optional
  // type-argument list (`db.execute<T>(...)` puts `<...>` between the method name and the paren).
  const callParenAfter = (nameIdx: number): number => {
    let j = nameIdx + 1;
    if (tokens[j]?.kind === SyntaxKind.LessThanToken) {
      let depth = 0;
      while (j < tokens.length) {
        const tk = tokens[j]!.kind;
        if (tk === SyntaxKind.LessThanToken) depth++;
        else if (tk === SyntaxKind.GreaterThanToken) depth--;
        else if (tk === SyntaxKind.GreaterThanGreaterThanToken) depth -= 2;
        else if (tk === SyntaxKind.GreaterThanGreaterThanGreaterThanToken) depth -= 3;
        j++;
        if (depth <= 0) break;
      }
    }
    return tokens[j]?.kind === SyntaxKind.OpenParenToken ? j : -1;
  };

  let rawDbLine: number | null = null;
  let parenDepth = 0;
  let sqlArgDepth: number | null = null;
  const sqlArgParens = new Set<number>();
  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i]!;
    if (tok.kind === SyntaxKind.OpenParenToken) {
      parenDepth++;
      if (sqlArgParens.has(i)) sqlArgDepth = parenDepth;
      continue;
    }
    if (tok.kind === SyntaxKind.CloseParenToken) {
      parenDepth--;
      if (sqlArgDepth !== null && parenDepth < sqlArgDepth) sqlArgDepth = null;
      continue;
    }
    if (
      tok.kind === SyntaxKind.NoSubstitutionTemplateLiteral ||
      tok.kind === SyntaxKind.TemplateHead ||
      tok.kind === SyntaxKind.TemplateMiddle ||
      tok.kind === SyntaxKind.TemplateTail
    ) {
      referencedInSqlText(tok.value);
      continue;
    }
    if (tok.kind === SyntaxKind.StringLiteral && sqlArgDepth !== null) {
      referencedInSqlText(tok.value);
      continue;
    }
    if (!isIdent(tok)) continue;
    const dot1 = tokens[i + 1];
    const name1 = tokens[i + 2];
    if (dot1?.kind !== SyntaxKind.DotToken || !isIdent(name1)) continue;
    // schema.<table> through a namespace schema import.
    if (schemaNamespaces.has(tok.text) && tenantExports.has(name1.text)) referencedTables.add(name1.text);
    // <rlsNs>.enterOwnerTenantScope through a namespace rls import (guard 4b bypass shape).
    if (
      rlsNamespaces.has(tok.text) &&
      name1.text === "enterOwnerTenantScope" &&
      !enterOwnerScopeImports.includes("enterOwnerTenantScope")
    ) {
      enterOwnerScopeImports.push("enterOwnerTenantScope");
    }
    // SQL-text argument context: <anything>.<raw|identifier|execute|query|unsafe>(...)
    if (SQL_TEXT_METHODS.has(name1.text)) {
      const parenIdx = callParenAfter(i + 2);
      if (parenIdx >= 0) sqlArgParens.add(parenIdx);
    }
    // Raw client call: <alias>.<rawMethod>( or <clientNs>.db.<rawMethod>(.
    if (rawDbLine !== null) continue;
    if (RAW_DB_METHODS.has(name1.text) && dbAliases.has(tok.text) && callParenAfter(i + 2) >= 0) {
      rawDbLine = lineAt(tok.pos);
      continue;
    }
    if (
      dbNamespaces.has(tok.text) &&
      name1.text === "db" &&
      tokens[i + 3]?.kind === SyntaxKind.DotToken &&
      isIdent(tokens[i + 4]) &&
      RAW_DB_METHODS.has(tokens[i + 4]!.text) &&
      callParenAfter(i + 4) >= 0
    ) {
      rawDbLine = lineAt(tok.pos);
    }
  }

  return { rawDbLine, referencedTables, ownerWriteImports, enterOwnerScopeImports };
}

