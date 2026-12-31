import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { DUP_DEBT, readSpecModulo, specIdErrors } from "./docs-spec-ids.mjs";

const e = (file, modulo) => ({ file, modulo });

test("lê modulo do frontmatter fechado, sem fechamento e sem frontmatter", () => {
  expect(readSpecModulo("---\nmodulo: M2\nestado: x\n---\n# t")).toBe("M2");
  expect(readSpecModulo("---\r\nmodulo: M5\r\n---\r\n")).toBe("M5");
  expect(readSpecModulo("---\nmodulo: M2\nestado: x\n# sem fechamento")).toBe("M2");
  expect(readSpecModulo("# sem frontmatter\nmodulo: M9")).toBe(null);
});

test("sem ID repetido não há erro", () => {
  expect(specIdErrors([e("a.md", "M1"), e("b.md", "M2")], {})).toEqual([]);
});

test("ID repetido fora da dívida registrada falha e nomeia os arquivos", () => {
  const errs = specIdErrors(
    [e("docs/specs/modulos/M9-a.md", "M9"), e("docs/specs/modulos/M9-b.md", "M9")],
    {},
  );
  expect(errs.length).toBe(1);
  expect(errs[0]).toContain("M9");
  expect(errs[0]).toContain("M9-b.md");
});

test("dívida registrada com a mesma contagem passa", () => {
  expect(specIdErrors([e("a", "M9"), e("b", "M9")], { M9: 2 })).toEqual([]);
});

test("ID repetido acima da dívida registrada falha", () => {
  const errs = specIdErrors([e("a", "M9"), e("b", "M9"), e("c", "M9")], { M9: 2 });
  expect(errs.length).toBe(1);
  expect(errs[0]).toContain("M9");
});

test("dívida já resolvida precisa sair da lista (stale)", () => {
  const errs = specIdErrors([e("a", "M9")], { M9: 2 });
  expect(errs.length).toBe(1);
  expect(errs[0]).toContain("stale");
});

test("a dívida registrada bate com docs/specs/modulos no repo", () => {
  const entries = readdirSync("docs/specs/modulos")
    .filter((f) => f.endsWith(".md"))
    .flatMap((f) => {
      const file = `docs/specs/modulos/${f}`;
      const modulo = readSpecModulo(readFileSync(file, "utf8"));
      return modulo ? [{ file, modulo }] : [];
    });
  expect(specIdErrors(entries, DUP_DEBT)).toEqual([]);
});
