// M33 L0 desk PII redaction (#304) without a database: contact and document patterns of free text.
import { describe, expect, test } from "bun:test";
import { redactPii } from "./sac-l0.ts";

describe("L0 PII redaction", () => {
  test("masks e-mail, phone and document patterns", () => {
    expect(redactPii("Escriba a ana.perez@example.co")).toBe("Escriba a a********@example.co");
    expect(redactPii("Llame al +57 300 123 4567")).toBe("Llame al ***********67");
    expect(redactPii("Documento 1020304050")).toBe("Documento ******4050");
  });

  test("leaves text without PII untouched", () => {
    expect(redactPii("Fuga de agua en torre 1")).toBe("Fuga de agua en torre 1");
  });

  test("masks every occurrence", () => {
    const out = redactPii("a@x.co y b@y.co");
    expect(out).not.toContain("a@x.co");
    expect(out).not.toContain("b@y.co");
  });
});
